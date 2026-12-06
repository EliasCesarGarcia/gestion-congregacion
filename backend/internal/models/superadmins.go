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
	FotoURL        string  `json:"foto_url" gorm:"column:foto_url"`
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

// SuperAdminPersona son los datos cargados de una persona (sin la contraseña).
// Lo que no está cargado llega como "" (o null en el grupo).
type SuperAdminPersona struct {
	ID              int    `json:"id" gorm:"column:id"`
	Apellido        string `json:"apellido" gorm:"column:apellido"`
	Nombre          string `json:"nombre" gorm:"column:nombre"`
	Usuario         string `json:"usuario" gorm:"column:usuario"`
	Contacto        string `json:"contacto" gorm:"column:contacto"`
	Email           string `json:"email" gorm:"column:email"`
	Estado          string `json:"estado" gorm:"column:estado"`
	Condicion       string `json:"condicion" gorm:"column:condicion"`
	Situacion1      string `json:"situacion_1" gorm:"column:situacion_1"`
	Situacion2      string `json:"situacion_2" gorm:"column:situacion_2"`
	Situacion3      string `json:"situacion_3" gorm:"column:situacion_3"`
	RolApp          string `json:"rol_app" gorm:"column:rol_app"`
	Grupo           *int   `json:"grupo" gorm:"column:grupo"`
	FechaAlta       string `json:"fecha_alta" gorm:"column:fecha_alta"`
	FechaBaja       string `json:"fecha_baja" gorm:"column:fecha_baja"`
	Detalles        string `json:"detalles" gorm:"column:detalles"`
	FotoURL         string `json:"foto_url" gorm:"column:foto_url"`
	Direccion       string `json:"direccion" gorm:"column:direccion"`
	Ciudad          string `json:"ciudad" gorm:"column:ciudad"`
	Partido         string `json:"partido" gorm:"column:partido"`
	ProvinciaEstado string `json:"provincia_estado" gorm:"column:provincia_estado"`
	Pais            string `json:"pais" gorm:"column:pais"`
	CodigoPostal    string `json:"codigo_postal" gorm:"column:codigo_postal"`
	CongregacionID  string `json:"congregacion_id" gorm:"column:congregacion_id"`
}

// SuperAdminCongregacion son los datos de la congregación de esa persona.
type SuperAdminCongregacion struct {
	ID                 string `json:"id" gorm:"column:id"`
	Nombre             string `json:"nombre" gorm:"column:nombre"`
	NumeroCongregacion string `json:"numero_congregacion" gorm:"column:numero_congregacion"`
	Region             string `json:"region" gorm:"column:region"`
	Direccion          string `json:"direccion" gorm:"column:direccion"`
	Ciudad             string `json:"ciudad" gorm:"column:ciudad"`
	Partido            string `json:"partido" gorm:"column:partido"`
	ProvinciaEstado    string `json:"provincia_estado" gorm:"column:provincia_estado"`
	Pais               string `json:"pais" gorm:"column:pais"`
	CodigoPostal       string `json:"codigo_postal" gorm:"column:codigo_postal"`
	Circuito           string `json:"circuito" gorm:"column:circuito"`
	ZonaHoraria        string `json:"zona_horaria" gorm:"column:zona_horaria"`
	Activa             bool   `json:"activa" gorm:"column:activa"`
	Personas           int64  `json:"personas" gorm:"column:personas"`
}

// SuperAdminEstado es un período de alta/baja de la persona, con sus motivos.
type SuperAdminEstado struct {
	ID           int64  `json:"id" gorm:"column:id"`
	FechaAlta    string `json:"fecha_alta" gorm:"column:fecha_alta"`
	FechaBaja    string `json:"fecha_baja" gorm:"column:fecha_baja"`
	MotivoAlta   string `json:"motivo_alta" gorm:"column:motivo_alta"`
	DetallesAlta string `json:"detalles_alta" gorm:"column:detalles_alta"`
	MotivoBaja   string `json:"motivo_baja" gorm:"column:motivo_baja"`
	DetallesBaja string `json:"detalles_baja" gorm:"column:detalles_baja"`
	AltaPor      string `json:"alta_por" gorm:"column:alta_por"`
	BajaPor      string `json:"baja_por" gorm:"column:baja_por"`
	Vigente      bool   `json:"vigente" gorm:"column:vigente"`
}

// SuperAdminDetalle es la ficha completa que se abre en la pantalla.
type SuperAdminDetalle struct {
	Persona      SuperAdminPersona       `json:"persona"`
	Congregacion *SuperAdminCongregacion `json:"congregacion"`
	Estados      []SuperAdminEstado      `json:"estados"`
}
