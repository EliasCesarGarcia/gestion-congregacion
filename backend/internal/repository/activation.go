/**
 * ARCHIVO: activation.go
 * UBICACIÓN: backend/internal/repository/activation.go
 * DESCRIPCIÓN: Consultas de core_invitaciones (códigos de activación) y
 * core_accesos_bloqueos (bloqueos de acceso). Nunca se guarda el código, solo
 * su HMAC. Las filas no se borran: quedan como historial.
 *
 * CAMBIOS (2026-12-17): tipo nuevo "espera" (espera de 24 horas tras fallar los
 * 3 intentos que quedan al desbloquear). Se cierra al desbloquear un encargado
 * o sola, a las 24 horas (cerrarEsperasVencidas, que se ejecuta antes de leer
 * los bloqueos). BloqueosAbiertos cuenta la espera como bloqueo automático y la
 * activación por código también la levanta.
 */

package repository

import (
	"context"
	"errors"
	"strings"
	"time"

	"gestion-congregacion/backend/internal/models"

	"gorm.io/gorm"
)

var (
	// ErrInvitacionInvalida: el código no existe, venció, se usó o se anuló.
	ErrInvitacionInvalida = errors.New("invitación no válida")
	// ErrUsuarioRepetido: otra persona ya usa ese nombre de usuario.
	ErrUsuarioRepetido = errors.New("usuario repetido")
	// ErrBloqueoManualVigente: la persona tiene el acceso bloqueado por un encargado.
	ErrBloqueoManualVigente = errors.New("acceso bloqueado")
)

// Condiciones de un código utilizable (alias: i, p, c).
const sqlInvitacionVigente = `
	FROM core_invitaciones i
	JOIN core_personas p ON p.id = i.persona_id AND p.congregacion_id = i.congregacion_id
	JOIN core_congregaciones c ON c.id = p.congregacion_id
	WHERE i.codigo_hash = ?::text
	  AND i.usado_at IS NULL AND i.anulado_at IS NULL AND i.expira_at > now()
	  AND p.estado = 'ALTA' AND c.activa
	  AND NOT EXISTS (SELECT 1 FROM core_accesos_bloqueos b
	                  WHERE b.persona_id = p.id AND b.tipo = 'manual' AND b.desbloqueado_at IS NULL)`

const sqlInvitacionDatos = `
	SELECT p.id AS persona_id,
	       COALESCE(p.apellido, '') AS apellido,
	       COALESCE(p.nombre, '') AS nombre,
	       COALESCE(c.nombre, '') AS congregacion,
	       COALESCE(p.username_temp, '') AS usuario,
	       COALESCE(p.rol_app, 'publicador') AS rol_app`

func (r *Repository) ctxCorto() (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.Background(), 5*time.Second)
}

func tieneBloqueoManual(tx *gorm.DB, personaID int) (bool, error) {
	var n int64
	err := tx.Raw(`SELECT count(*) FROM core_accesos_bloqueos
		WHERE persona_id = ?::integer AND tipo = 'manual' AND desbloqueado_at IS NULL`, personaID).Scan(&n).Error
	return n > 0, err
}

func anularInvitaciones(tx *gorm.DB, personaID int) error {
	return tx.Exec(`UPDATE core_invitaciones SET anulado_at = now()
		WHERE persona_id = ?::integer AND usado_at IS NULL AND anulado_at IS NULL`, personaID).Error
}

// CrearInvitacion anula el código anterior de la persona y guarda el nuevo.
func (r *Repository) CrearInvitacion(personaID int, congregacionID, codigoHash string, vence time.Time, actorID string) error {
	ctx, cancel := r.ctxCorto()
	defer cancel()
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var fila []int
		if err := tx.Raw("SELECT id FROM core_personas WHERE id = ?::integer FOR UPDATE", personaID).Scan(&fila).Error; err != nil {
			return err
		}
		if len(fila) == 0 {
			return ErrPersonaInexistente
		}
		bloqueada, err := tieneBloqueoManual(tx, personaID)
		if err != nil {
			return err
		}
		if bloqueada {
			return ErrBloqueoManualVigente
		}
		if err := anularInvitaciones(tx, personaID); err != nil {
			return err
		}
		return tx.Exec(`
			INSERT INTO core_invitaciones (persona_id, congregacion_id, codigo_hash, expira_at, creado_por)
			VALUES (?::integer, ?::uuid, ?::text, ?::timestamptz, NULLIF(?::text,'')::integer)`,
			personaID, congregacionID, codigoHash, vence, actorID).Error
	})
}

// InvitacionPorHash devuelve a quién pertenece un código utilizable.
func (r *Repository) InvitacionPorHash(codigoHash string) (*models.Invitacion, error) {
	ctx, cancel := r.ctxCorto()
	defer cancel()
	var filas []models.Invitacion
	if err := r.db.WithContext(ctx).Raw(sqlInvitacionDatos+sqlInvitacionVigente, codigoHash).Scan(&filas).Error; err != nil {
		return nil, err
	}
	if len(filas) == 0 {
		return nil, ErrInvitacionInvalida
	}
	return &filas[0], nil
}

// AnularInvitacion deja sin efecto un código ("No soy yo").
func (r *Repository) AnularInvitacion(codigoHash string) error {
	ctx, cancel := r.ctxCorto()
	defer cancel()
	res := r.db.WithContext(ctx).Exec(`UPDATE core_invitaciones SET anulado_at = now()
		WHERE codigo_hash = ?::text AND usado_at IS NULL AND anulado_at IS NULL`, codigoHash)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrInvitacionInvalida
	}
	return nil
}

// ConsumirInvitacion guarda usuario y contraseña, marca el código como usado,
// cierra las sesiones y levanta el bloqueo por intentos y la espera de 24 horas,
// todo junto.
func (r *Repository) ConsumirInvitacion(codigoHash, usuario, claveHash string) (int, error) {
	ctx, cancel := r.ctxCorto()
	defer cancel()
	personaID := 0
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var ids []int
		if err := tx.Raw("SELECT p.id"+sqlInvitacionVigente+" FOR UPDATE OF i, p", codigoHash).Scan(&ids).Error; err != nil {
			return err
		}
		if len(ids) == 0 {
			return ErrInvitacionInvalida
		}
		personaID = ids[0]

		var repetidos int64
		if err := tx.Raw(`SELECT count(*) FROM core_personas
			WHERE lower(username_temp) = lower(?::text) AND id <> ?::integer`, usuario, personaID).Scan(&repetidos).Error; err != nil {
			return err
		}
		if repetidos > 0 {
			return ErrUsuarioRepetido
		}
		if err := tx.Exec(`
			UPDATE core_personas
			SET username_temp = ?::text, password_hash = ?::text, password_changed_at = now(),
			    sesion_version = sesion_version + 1
			WHERE id = ?::integer`, usuario, claveHash, personaID).Error; err != nil {
			if strings.Contains(err.Error(), "23505") {
				return ErrUsuarioRepetido
			}
			return err
		}
		if err := tx.Exec("UPDATE core_invitaciones SET usado_at = now() WHERE codigo_hash = ?::text", codigoHash).Error; err != nil {
			return err
		}
		return tx.Exec(`UPDATE core_accesos_bloqueos
			SET desbloqueado_at = now(), detalles_desbloqueo = 'Acceso restablecido con un código'
			WHERE persona_id = ?::integer AND tipo IN ('intentos', 'espera') AND desbloqueado_at IS NULL`, personaID).Error
	})
	return personaID, err
}

// CuentaDePersona: usuario y si ya tiene contraseña.
func (r *Repository) CuentaDePersona(personaID int) (string, bool, error) {
	ctx, cancel := r.ctxCorto()
	defer cancel()
	var f struct {
		Usuario string `gorm:"column:usuario"`
		Clave   bool   `gorm:"column:clave"`
	}
	err := r.db.WithContext(ctx).Raw(`
		SELECT COALESCE(username_temp, '') AS usuario, COALESCE(password_hash, '') <> '' AS clave
		FROM core_personas WHERE id = ?::integer`, personaID).Scan(&f).Error
	return f.Usuario, f.Clave && f.Usuario != "", err
}

// VenceInvitacion: vencimiento del código vigente (nil si no hay).
func (r *Repository) VenceInvitacion(personaID int) (*time.Time, error) {
	ctx, cancel := r.ctxCorto()
	defer cancel()
	var filas []struct {
		Vence time.Time `gorm:"column:expira_at"`
	}
	err := r.db.WithContext(ctx).Raw(`
		SELECT expira_at FROM core_invitaciones
		WHERE persona_id = ?::integer AND usado_at IS NULL AND anulado_at IS NULL AND expira_at > now()
		LIMIT 1`, personaID).Scan(&filas).Error
	if err != nil || len(filas) == 0 {
		return nil, err
	}
	return &filas[0].Vence, nil
}

// cerrarEsperasVencidas cierra las esperas de 24 horas que ya cumplieron su
// plazo y nadie desbloqueó. Queda "Hasta" = "Desde" + 24 horas. El plazo es el
// mismo que bloqueoVentana (service/access_lock.go).
func (r *Repository) cerrarEsperasVencidas(personaID int) error {
	ctx, cancel := r.ctxCorto()
	defer cancel()
	return r.db.WithContext(ctx).Exec(`
		UPDATE core_accesos_bloqueos
		SET desbloqueado_at = bloqueado_at + interval '24 hours',
		    detalles_desbloqueo = 'Venció a las 24 horas'
		WHERE persona_id = ?::integer AND tipo = 'espera' AND desbloqueado_at IS NULL
		  AND bloqueado_at <= now() - interval '24 hours'`, personaID).Error
}

// ListBloqueos: los últimos 20 bloqueos, los abiertos primero.
func (r *Repository) ListBloqueos(personaID int) ([]models.BloqueoAcceso, error) {
	if err := r.cerrarEsperasVencidas(personaID); err != nil {
		return nil, err
	}
	ctx, cancel := r.ctxCorto()
	defer cancel()
	lista := []models.BloqueoAcceso{}
	err := r.db.WithContext(ctx).Raw(`
		SELECT b.tipo, COALESCE(b.motivo, '') AS motivo, COALESCE(b.detalles, '') AS detalles,
		       COALESCE(bp.apellido || ' ' || bp.nombre, '') AS bloqueado_por, b.bloqueado_at,
		       COALESCE(dp.apellido || ' ' || dp.nombre, '') AS desbloqueado_por, b.desbloqueado_at,
		       COALESCE(b.detalles_desbloqueo, '') AS detalles_desbloqueo
		FROM core_accesos_bloqueos b
		LEFT JOIN core_personas bp ON bp.id = b.bloqueado_por
		LEFT JOIN core_personas dp ON dp.id = b.desbloqueado_por
		WHERE b.persona_id = ?::integer
		ORDER BY (b.desbloqueado_at IS NULL) DESC, b.bloqueado_at DESC
		LIMIT 20`, personaID).Scan(&lista).Error
	return lista, err
}

// BloqueosAbiertos dice qué bloqueos tiene hoy la persona. La espera de 24
// horas cuenta como bloqueo automático (intentos).
func (r *Repository) BloqueosAbiertos(personaID int) (manual, intentos bool, err error) {
	if err = r.cerrarEsperasVencidas(personaID); err != nil {
		return false, false, err
	}
	ctx, cancel := r.ctxCorto()
	defer cancel()
	var tipos []string
	err = r.db.WithContext(ctx).Raw(`
		SELECT tipo FROM core_accesos_bloqueos
		WHERE persona_id = ?::integer AND desbloqueado_at IS NULL`, personaID).Scan(&tipos).Error
	for _, t := range tipos {
		manual = manual || t == "manual"
		intentos = intentos || t == "intentos" || t == "espera"
	}
	return manual, intentos, err
}

// CrearBloqueo abre un bloqueo (manual, intentos o espera). El manual además
// cierra las sesiones y anula el código pendiente. Devuelve false si ya había
// uno abierto de ese tipo.
func (r *Repository) CrearBloqueo(personaID int, tipo string, motivoID *int64, detalles, actorID string) (bool, error) {
	ctx, cancel := r.ctxCorto()
	defer cancel()
	creado := false
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		res := tx.Exec(`
			INSERT INTO core_accesos_bloqueos (persona_id, tipo, motivo_id, motivo, detalles, bloqueado_por)
			VALUES (?::integer, ?::text, ?::integer,
			        (SELECT m.nombre FROM core_motivos m WHERE m.id = ?::integer),
			        NULLIF(?::text,''), NULLIF(?::text,'')::integer)
			ON CONFLICT DO NOTHING`,
			personaID, tipo, motivoRolParam(motivoID), motivoRolParam(motivoID), detalles, actorID)
		if res.Error != nil {
			return res.Error
		}
		creado = res.RowsAffected > 0
		if !creado || tipo != "manual" {
			return nil
		}
		if err := anularInvitaciones(tx, personaID); err != nil {
			return err
		}
		return tx.Exec("UPDATE core_personas SET sesion_version = sesion_version + 1 WHERE id = ?::integer", personaID).Error
	})
	return creado, err
}

// CerrarBloqueos levanta los bloqueos abiertos y devuelve cuántos eran.
func (r *Repository) CerrarBloqueos(personaID int, detalles, actorID string) (int64, error) {
	ctx, cancel := r.ctxCorto()
	defer cancel()
	res := r.db.WithContext(ctx).Exec(`
		UPDATE core_accesos_bloqueos
		SET desbloqueado_at = now(), desbloqueado_por = NULLIF(?::text,'')::integer,
		    detalles_desbloqueo = NULLIF(?::text,'')
		WHERE persona_id = ?::integer AND desbloqueado_at IS NULL`, actorID, detalles, personaID)
	return res.RowsAffected, res.Error
}
