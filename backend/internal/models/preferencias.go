/**
 * ARCHIVO: preferencias.go
 * UBICACIÓN: backend/internal/models/preferencias.go
 * DESCRIPCIÓN: Modelos de las preferencias por cuenta (T3): tema, tamaño de
 * letra, idioma, notificaciones por canal y un campo extensible para lo que se
 * sume a Configuración más adelante (por ejemplo, Google Calendar).
 */

package models

// PreferenciasUsuario: lo que devuelve GET /api/me/preferencias.
// Tema, TamanoFuente e Idioma vienen null si la persona todavía no guardó
// ninguno (en ese caso el navegador sube los suyos). Las notificaciones están
// activadas por defecto: un canal sin dato vale true.
type PreferenciasUsuario struct {
	Tema           *string         `json:"tema"`
	TamanoFuente   *string         `json:"tamano_fuente"`
	Idioma         *string         `json:"idioma"`
	Notificaciones map[string]bool `json:"notificaciones"`
	Extra          map[string]any  `json:"extra"`
	ActualizadoAt  *string         `json:"actualizado_at"`
}

// PreferenciasEntrada: cuerpo de PUT /api/me/preferencias. Todo es opcional:
// solo se cambia lo que viene. Las notificaciones y el extra se FUSIONAN con lo
// que ya había (una clave no enviada no se borra).
type PreferenciasEntrada struct {
	Tema           *string         `json:"tema"`
	TamanoFuente   *string         `json:"tamano_fuente"`
	Idioma         *string         `json:"idioma"`
	Notificaciones map[string]bool `json:"notificaciones"`
	Extra          map[string]any  `json:"extra"`
}

// PreferenciasFila: la fila tal como sale de la base. Los dos jsonb se leen
// como texto y el servicio los convierte.
type PreferenciasFila struct {
	Tema           *string `gorm:"column:tema"`
	TamanoFuente   *string `gorm:"column:tamano_fuente"`
	Idioma         *string `gorm:"column:idioma"`
	Notificaciones string  `gorm:"column:notificaciones"`
	Extra          string  `gorm:"column:extra"`
	ActualizadoAt  *string `gorm:"column:actualizado_at"`
}
