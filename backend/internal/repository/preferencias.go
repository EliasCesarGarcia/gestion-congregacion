/**
 * ARCHIVO: preferencias.go
 * UBICACIÓN: backend/internal/repository/preferencias.go
 * DESCRIPCIÓN: Consultas de las preferencias por cuenta (tabla
 * core_preferencias_usuario). Sin lógica de negocio: el servicio ya validó todo.
 */

package repository

import (
	"context"
	"time"

	"gestion-congregacion/backend/internal/models"
)

// GetPreferencias devuelve la fila de la persona, o (nil, nil) si todavía no
// guardó ninguna preferencia.
func (r *Repository) GetPreferencias(personaID int) (*models.PreferenciasFila, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var f models.PreferenciasFila
	res := r.db.WithContext(ctx).Raw(`
		SELECT tema,
		       tamano_fuente,
		       idioma,
		       notificaciones::text AS notificaciones,
		       extra::text AS extra,
		       to_char(actualizado_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS actualizado_at
		FROM core_preferencias_usuario
		WHERE persona_id = ?
		LIMIT 1`, personaID).Scan(&f)
	if res.Error != nil {
		return nil, res.Error
	}
	if res.RowsAffected == 0 {
		return nil, nil
	}
	return &f, nil
}

// GuardarPreferencias crea o actualiza la fila de la persona en una sola
// sentencia. tema, tamano e idioma en nil no cambian lo que ya hay.
// notifJSON y extraJSON son objetos JSON ("{}" si no hay nada) y se FUSIONAN
// con los que ya estaban guardados; al crear la fila, las notificaciones
// parten de "todo activado" y se les aplica lo recibido.
func (r *Repository) GuardarPreferencias(personaID int, tema, tamano, idioma *string, notifJSON, extraJSON string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	return r.db.WithContext(ctx).Exec(`
		INSERT INTO core_preferencias_usuario AS p
			(persona_id, tema, tamano_fuente, idioma, notificaciones, extra, actualizado_at)
		VALUES
			(?, ?, ?, ?,
			 '{"correo": true, "red_social": true, "dispositivo": true}'::jsonb || ?::jsonb,
			 ?::jsonb,
			 now())
		ON CONFLICT (persona_id) DO UPDATE SET
			tema           = COALESCE(EXCLUDED.tema, p.tema),
			tamano_fuente  = COALESCE(EXCLUDED.tamano_fuente, p.tamano_fuente),
			idioma         = COALESCE(EXCLUDED.idioma, p.idioma),
			notificaciones = p.notificaciones || ?::jsonb,
			extra          = p.extra || ?::jsonb,
			actualizado_at = now()`,
		personaID, tema, tamano, idioma, notifJSON, extraJSON, notifJSON, extraJSON,
	).Error
}
