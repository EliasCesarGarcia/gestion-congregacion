/**
 * ARCHIVO: activation.go
 * UBICACIÓN: backend/internal/models/activation.go
 * DESCRIPCIÓN: Datos de la activación por código y del bloqueo de acceso.
 */

package models

import "time"

// Invitacion: a quién pertenece un código vigente. No se envía tal cual al cliente.
type Invitacion struct {
	PersonaID    int    `gorm:"column:persona_id"`
	Apellido     string `gorm:"column:apellido"`
	Nombre       string `gorm:"column:nombre"`
	Congregacion string `gorm:"column:congregacion"`
	Usuario      string `gorm:"column:usuario"`
	RolApp       string `gorm:"column:rol_app"`
}

// DatosInvitacion: lo que ve quien escribió un código válido.
type DatosInvitacion struct {
	Apellido     string `json:"apellido"`
	Nombre       string `json:"nombre"`
	Congregacion string `json:"congregacion"`
	Usuario      string `json:"usuario_actual"`
	ClaveMinima  int    `json:"clave_minima"`
}

// BloqueoAcceso: una fila de core_accesos_bloqueos. Tipo: "manual" o "intentos".
type BloqueoAcceso struct {
	Tipo               string     `json:"tipo" gorm:"column:tipo"`
	Motivo             string     `json:"motivo" gorm:"column:motivo"`
	Detalles           string     `json:"detalles" gorm:"column:detalles"`
	BloqueadoPor       string     `json:"bloqueado_por" gorm:"column:bloqueado_por"`
	BloqueadoAt        time.Time  `json:"bloqueado_at" gorm:"column:bloqueado_at"`
	DesbloqueadoPor    string     `json:"desbloqueado_por" gorm:"column:desbloqueado_por"`
	DesbloqueadoAt     *time.Time `json:"desbloqueado_at" gorm:"column:desbloqueado_at"`
	DetallesDesbloqueo string     `json:"detalles_desbloqueo" gorm:"column:detalles_desbloqueo"`
}

// EstadoAcceso: lo que muestra la ficha de la persona.
type EstadoAcceso struct {
	TieneCuenta     bool            `json:"tiene_cuenta"`
	Usuario         string          `json:"usuario"`
	InvitacionVence *time.Time      `json:"invitacion_vence"`
	Bloqueos        []BloqueoAcceso `json:"bloqueos"`
	Espera24h       bool            `json:"espera_24h"`
	Historial       []BloqueoAcceso `json:"historial"`
	PuedeGestionar  bool            `json:"puede_gestionar"`
}
