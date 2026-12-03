/**
 * ARCHIVO: cargos_acceso.go
 * UBICACIÓN: backend/internal/repository/cargos_acceso.go
 * DESCRIPCIÓN: Congregación de una fila del historial de cargos
 * (core_personas_roles_historial). La usa el servidor para impedir que alguien
 * que no es superadmin corrija cargos de otra congregación.
 */

package repository

// CongregacionDeFilaCargo devuelve el id de la congregación de la fila.
// ErrFilaInexistente si la fila no existe.
func (r *Repository) CongregacionDeFilaCargo(id int64) (string, error) {
	var ids []string
	if err := r.db.Raw(
		"SELECT congregacion_id::text FROM core_personas_roles_historial WHERE id = ?::bigint LIMIT 1", id).Scan(&ids).Error; err != nil {
		return "", err
	}
	if len(ids) == 0 {
		return "", ErrFilaInexistente
	}
	return ids[0], nil
}
