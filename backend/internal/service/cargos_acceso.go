/**
 * ARCHIVO: cargos_acceso.go
 * UBICACIÓN: backend/internal/service/cargos_acceso.go
 * DESCRIPCIÓN: Dato que necesita el servidor para decidir si quien NO es
 * superadmin puede corregir una fila del historial de cargos: de qué
 * congregación es esa fila. (El resto de las reglas de cargos está en cargos.go.)
 */

package service

// CongregacionDeFilaCargo devuelve la congregación a la que pertenece una fila
// del historial de cargos. ErrFilaHistorialNoExiste si la fila no existe.
func (s *Service) CongregacionDeFilaCargo(id int64) (string, error) {
	if id <= 0 {
		return "", errDatosPersona("falta el registro a corregir")
	}
	cong, err := s.repo.CongregacionDeFilaCargo(id)
	if err != nil {
		return "", traducirErrorCargo(err)
	}
	return cong, nil
}
