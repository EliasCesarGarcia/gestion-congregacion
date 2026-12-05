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

// EstadoPersona devuelve el estado (ALTA/BAJA) de una persona y si existe.
func (r *Repository) EstadoPersona(id int) (string, bool, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	var estados []string
	err := r.db.WithContext(ctx).Table("core_personas").
		Where("id = ?", id).Limit(1).Pluck("estado", &estados).Error
	if err != nil || len(estados) == 0 {
		return "", false, err
	}
	return estados[0], true, nil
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
