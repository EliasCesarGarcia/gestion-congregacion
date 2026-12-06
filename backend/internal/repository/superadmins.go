/**
 * ARCHIVO: superadmins.go
 * UBICACIÓN: backend/internal/repository/superadmins.go
 * DESCRIPCIÓN: Consultas de la tabla core_superadmins (T4, parte 2). Solo
 * acceso a datos: las reglas (quién puede otorgar, no quitar titulares, etc.)
 * están en service/superadmins.go.
 */

package repository

import (
	"context"
	"time"

	"gestion-congregacion/backend/internal/models"
)

// Zona en la que se calcula el día de cada fecha que se muestra.
const zonaSuperAdmins = "America/Argentina/Buenos_Aires"

// Columnas y uniones de la lista de la pantalla.
const consultaSuperAdmins = `
SELECT s.id,
       s.persona_id,
       trim(p.apellido || ' ' || p.nombre) AS nombre,
       COALESCE(c.nombre || CASE WHEN COALESCE(c.numero_congregacion::text, '') <> ''
                                 THEN ' (' || c.numero_congregacion::text || ')' ELSE '' END, '') AS congregacion,
       COALESCE(p.url_imagen, '') AS foto_url,
       to_char(s.fecha_inicio AT TIME ZONE ?, 'YYYY-MM-DD') AS fecha_inicio,
       to_char(s.fecha_fin AT TIME ZONE ?, 'YYYY-MM-DD') AS fecha_fin,
       COALESCE(trim(po.apellido || ' ' || po.nombre), '') AS otorgado_por,
       COALESCE(trim(pq.apellido || ' ' || pq.nombre), '') AS quitado_por,
       COALESCE(s.detalles, '') AS detalles,
       COALESCE(s.detalles_quitar, '') AS detalles_quitar,
       (s.fecha_fin IS NULL) AS vigente
  FROM core_superadmins s
  JOIN core_personas p ON p.id = s.persona_id
  LEFT JOIN core_congregaciones c ON c.id = p.congregacion_id
  LEFT JOIN core_personas po ON po.id = s.otorgado_por
  LEFT JOIN core_personas pq ON pq.id = s.quitado_por
 ORDER BY s.fecha_inicio DESC, s.id DESC`

// SuperAdminsVigentesIDs devuelve los ids de persona con un período abierto.
func (r *Repository) SuperAdminsVigentesIDs() ([]int, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	var ids []int
	err := r.db.WithContext(ctx).Table("core_superadmins").
		Where("fecha_fin IS NULL").
		Pluck("persona_id", &ids).Error
	return ids, err
}

// ListSuperAdmins devuelve todos los períodos (vigentes y cerrados), del más
// nuevo al más viejo.
func (r *Repository) ListSuperAdmins() ([]models.SuperAdminFila, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var filas []models.SuperAdminFila
	err := r.db.WithContext(ctx).
		Raw(consultaSuperAdmins, zonaSuperAdmins, zonaSuperAdmins).
		Scan(&filas).Error
	return filas, err
}

// PersonasParaTitulares trae nombre y congregación de las personas dadas
// (los titulares, que salen de la variable de entorno y no tienen fila).
func (r *Repository) PersonasParaTitulares(ids []int) ([]models.SuperAdminFila, error) {
	if len(ids) == 0 {
		return []models.SuperAdminFila{}, nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var filas []models.SuperAdminFila
	err := r.db.WithContext(ctx).Raw(`
SELECT 0 AS id,
       p.id AS persona_id,
       trim(p.apellido || ' ' || p.nombre) AS nombre,
       COALESCE(c.nombre || CASE WHEN COALESCE(c.numero_congregacion::text, '') <> ''
                                 THEN ' (' || c.numero_congregacion::text || ')' ELSE '' END, '') AS congregacion,
       COALESCE(p.url_imagen, '') AS foto_url,
       '' AS fecha_inicio,
       NULL AS fecha_fin,
       '' AS otorgado_por,
       '' AS quitado_por,
       '' AS detalles,
       '' AS detalles_quitar,
       true AS vigente
  FROM core_personas p
  LEFT JOIN core_congregaciones c ON c.id = p.congregacion_id
 WHERE p.id IN ?
 ORDER BY p.id`, ids).Scan(&filas).Error
	return filas, err
}

// DatosParaSuperAdmin devuelve el estado (ALTA/BAJA) de una persona, si
// pertenece a una congregación que existe en el sitio y si la persona existe.
func (r *Repository) DatosParaSuperAdmin(id int) (estado string, conCongregacion bool, existe bool, err error) {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	var filas []struct {
		Estado          string `gorm:"column:estado"`
		ConCongregacion bool   `gorm:"column:con_congregacion"`
	}
	err = r.db.WithContext(ctx).Raw(`
SELECT p.estado, (c.id IS NOT NULL) AS con_congregacion
  FROM core_personas p
  LEFT JOIN core_congregaciones c ON c.id = p.congregacion_id
 WHERE p.id = ?`, id).Scan(&filas).Error
	if err != nil || len(filas) == 0 {
		return "", false, false, err
	}
	return filas[0].Estado, filas[0].ConCongregacion, true, nil
}

// TuvoSuperAdmin: la persona tiene al menos un período (abierto o cerrado).
func (r *Repository) TuvoSuperAdmin(personaID int) (bool, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	var cuantas int64
	err := r.db.WithContext(ctx).Table("core_superadmins").
		Where("persona_id = ?", personaID).Count(&cuantas).Error
	return cuantas > 0, err
}

// PersonaParaSuperAdmin trae todos los datos cargados de la persona, sin la
// contraseña. Devuelve nil si no existe.
func (r *Repository) PersonaParaSuperAdmin(id int) (*models.SuperAdminPersona, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var filas []models.SuperAdminPersona
	err := r.db.WithContext(ctx).Raw(`
SELECT p.id,
       p.apellido,
       p.nombre,
       COALESCE(p.username_temp, '') AS usuario,
       COALESCE(p.contacto, '') AS contacto,
       COALESCE(p.email, '') AS email,
       p.estado,
       COALESCE(p.condicion::text, '') AS condicion,
       p.situacion_1,
       COALESCE(p.situacion_2, '') AS situacion_2,
       COALESCE(p.situacion_3, '') AS situacion_3,
       p.rol_app,
       (SELECT m.numero_grupo FROM core_grupos_movimientos m
         WHERE m.persona_id = p.id AND m.vigente LIMIT 1) AS grupo,
       COALESCE(to_char(p.fecha_alta, 'YYYY-MM-DD'), '') AS fecha_alta,
       COALESCE(to_char(p.fecha_baja, 'YYYY-MM-DD'), '') AS fecha_baja,
       COALESCE(p.detalles, '') AS detalles,
       COALESCE(p.url_imagen, '') AS foto_url,
       COALESCE(p.direccion, '') AS direccion,
       COALESCE(p.ciudad, '') AS ciudad,
       COALESCE(p.partido, '') AS partido,
       COALESCE(p.provincia_estado, '') AS provincia_estado,
       COALESCE(p.pais, '') AS pais,
       COALESCE(p.codigo_postal, '') AS codigo_postal,
       COALESCE(p.congregacion_id::text, '') AS congregacion_id
  FROM core_personas p
 WHERE p.id = ?`, id).Scan(&filas).Error
	if err != nil || len(filas) == 0 {
		return nil, err
	}
	return &filas[0], nil
}

// CongregacionParaSuperAdmin trae los datos de una congregación y cuántas
// personas en alta tiene. Devuelve nil si no existe.
func (r *Repository) CongregacionParaSuperAdmin(id string) (*models.SuperAdminCongregacion, error) {
	if id == "" {
		return nil, nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var filas []models.SuperAdminCongregacion
	err := r.db.WithContext(ctx).Raw(`
SELECT c.id::text AS id,
       c.nombre,
       COALESCE(c.numero_congregacion::text, '') AS numero_congregacion,
       COALESCE(c.region::text, '') AS region,
       COALESCE(c.direccion::text, '') AS direccion,
       COALESCE(c.ciudad::text, '') AS ciudad,
       COALESCE(c.partido::text, '') AS partido,
       COALESCE(c.provincia_estado::text, '') AS provincia_estado,
       COALESCE(c.pais::text, '') AS pais,
       COALESCE(c.codigo_postal::text, '') AS codigo_postal,
       COALESCE(c.circuito::text, '') AS circuito,
       COALESCE(c.zona_horaria::text, '') AS zona_horaria,
       COALESCE(c.activa, false) AS activa,
       (SELECT count(*) FROM core_personas x
         WHERE x.congregacion_id = c.id AND x.estado = 'ALTA') AS personas
  FROM core_congregaciones c
 WHERE c.id::text = ?`, id).Scan(&filas).Error
	if err != nil || len(filas) == 0 {
		return nil, err
	}
	return &filas[0], nil
}

// EstadosParaSuperAdmin trae los períodos de alta y baja de la persona, con
// sus motivos, del más nuevo al más viejo. "alta_por" y "baja_por" salen con el
// nombre de la persona (si el dato guardado es un id) o tal como estén.
func (r *Repository) EstadosParaSuperAdmin(personaID int) ([]models.SuperAdminEstado, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var filas []models.SuperAdminEstado
	err := r.db.WithContext(ctx).Raw(`
SELECT h.id,
       COALESCE(to_char(h.fecha_alta, 'YYYY-MM-DD'), '') AS fecha_alta,
       COALESCE(to_char(h.fecha_baja, 'YYYY-MM-DD'), '') AS fecha_baja,
       COALESCE(h.motivo_alta, '') AS motivo_alta,
       COALESCE(h.detalles_alta, '') AS detalles_alta,
       COALESCE(h.motivo_baja, '') AS motivo_baja,
       COALESCE(h.detalles, '') AS detalles_baja,
       COALESCE(NULLIF(trim(pa.apellido || ' ' || pa.nombre), ''), COALESCE(h.alta_por::text, '')) AS alta_por,
       COALESCE(NULLIF(trim(pb.apellido || ' ' || pb.nombre), ''), COALESCE(h.baja_por::text, '')) AS baja_por,
       COALESCE(h.vigente, false) AS vigente
  FROM core_personas_estado_historial h
  LEFT JOIN core_personas pa ON pa.id::text = h.alta_por::text
  LEFT JOIN core_personas pb ON pb.id::text = h.baja_por::text
 WHERE h.persona_id = ?
 ORDER BY h.fecha_alta DESC NULLS LAST, h.id DESC`, personaID).Scan(&filas).Error
	return filas, err
}

// InsertarSuperAdmin abre un período. Un índice único parcial impide dos
// períodos abiertos de la misma persona (el error 23505 lo detecta el service).
func (r *Repository) InsertarSuperAdmin(personaID, otorgadoPor int, detalles string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	return r.db.WithContext(ctx).Exec(
		`INSERT INTO core_superadmins (persona_id, otorgado_por, detalles)
		 VALUES (?, ?, NULLIF(?, ''))`,
		personaID, otorgadoPor, detalles).Error
}

// CerrarSuperAdmin cierra el período abierto de una persona. Devuelve cuántas
// filas cerró (0 si no era superadmin).
func (r *Repository) CerrarSuperAdmin(personaID, quitadoPor int, detalles string) (int64, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	res := r.db.WithContext(ctx).Exec(
		`UPDATE core_superadmins
		    SET fecha_fin = now(), quitado_por = ?, detalles_quitar = NULLIF(?, '')
		  WHERE persona_id = ? AND fecha_fin IS NULL`,
		quitadoPor, detalles, personaID)
	return res.RowsAffected, res.Error
}
