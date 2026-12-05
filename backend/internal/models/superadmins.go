/**
 * ARCHIVO: superadmins.go
 * UBICACIÓN: backend/internal/models/superadmins.go
 * DESCRIPCIÓN: Modelos de la tabla core_superadmins (T4, parte 2): quién es
 * superadministrador, desde cuándo, quién le dio el permiso y, si ya lo
 * perdió, quién se lo quitó. Una fila por período; nunca se borra.
 *
 * Las fechas salen como texto "AAAA-MM-DD" (ya convertidas a la zona del
 * dueño en la consulta), para que el huso horario no cambie el día en
 * pantalla.
 */

package models

// SuperAdminFila es un período de superadmin (o un titular, que no tiene fila
// en la tabla: sus campos de fecha y de otorgamiento quedan vacíos).
type SuperAdminFila struct {
	ID             int64   `json:"id" gorm:"column:id"`
	PersonaID      int     `json:"persona_id" gorm:"column:persona_id"`
	Nombre         string  `json:"nombre" gorm:"column:nombre"`
	Congregacion   string  `json:"congregacion" gorm:"column:congregacion"`
	FechaInicio    string  `json:"fecha_inicio" gorm:"column:fecha_inicio"`
	FechaFin       *string `json:"fecha_fin" gorm:"column:fecha_fin"`
	OtorgadoPor    string  `json:"otorgado_por" gorm:"column:otorgado_por"`
	QuitadoPor     string  `json:"quitado_por" gorm:"column:quitado_por"`
	Detalles       string  `json:"detalles" gorm:"column:detalles"`
	DetallesQuitar string  `json:"detalles_quitar" gorm:"column:detalles_quitar"`
	Vigente        bool    `json:"vigente" gorm:"column:vigente"`
}

// SuperAdminsLista es lo que ve la pantalla "Superadministradores".
//   - Titulares: ids de la variable SUPERADMIN_PERSONA_IDS (siempre superadmin).
//   - Vigentes: superadmins con fila abierta en la tabla.
//   - Historial: períodos ya cerrados.
//   - PuedeGestionar: true solo para un titular (agrega y quita a otros).
type SuperAdminsLista struct {
	Titulares      []SuperAdminFila `json:"titulares"`
	Vigentes       []SuperAdminFila `json:"vigentes"`
	Historial      []SuperAdminFila `json:"historial"`
	PuedeGestionar bool             `json:"puede_gestionar"`
}
