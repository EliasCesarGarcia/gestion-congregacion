package models

type Publicacion struct {
	ID                string `gorm:"primaryKey" json:"id"`
	NombrePublicacion string `json:"nombre_publicacion"`
	Tipo              string `json:"tipo"`
	Siglas            string `json:"siglas"`
	URLPortada        string `json:"url_portada"`
}

type Usuario struct {
	ID                 string `gorm:"primaryKey" json:"id"`
	PersonaID          int    `json:"persona_id" gorm:"column:persona_id"`
	NombreCompleto     string `json:"nombre_completo" gorm:"column:nombre_completo"`
	Email              string `json:"email" gorm:"column:email"`
	Contacto           string `json:"contacto" gorm:"column:contacto"`
	Estado             string `json:"estado" gorm:"column:estado"` // ALTA/BAJA
	FotoURL            string `json:"foto_url" gorm:"column:foto_url"`
	CongregacionID     string `json:"congregacion_id" gorm:"column:congregacion_id"`
	RolApp             string `json:"rol_app" gorm:"column:rol_app"`
	CongActiva         bool   `json:"-" gorm:"column:cong_activa"`
	CongregacionNombre string `json:"congregacion_nombre" gorm:"column:congregacion_nombre"`
	NumeroCongregacion string `json:"numero_congregacion" gorm:"column:numero_congregacion"`

	// --- NUEVO CAMPO PARA ESCALABILIDAD GLOBAL ---
	ZonaHoraria string `json:"zona_horaria" gorm:"column:zona_horaria"`

	// Campos de ubicación restaurados
	Region       string `json:"region" gorm:"column:region"`
	Pais         string `json:"pais" gorm:"column:pais"`
	Provincia    string `json:"provincia" gorm:"column:provincia"`
	Partido      string `json:"partido" gorm:"column:partido"`
	Ciudad       string `json:"ciudad" gorm:"column:ciudad"`
	Direccion    string `json:"direccion" gorm:"column:direccion"`
	CodigoPostal string `json:"codigo_postal" gorm:"column:codigo_postal"`

	EsAdminLocal      bool   `json:"es_admin_local"`
	Username          string `json:"username" gorm:"column:username_temp"`
	PasswordHash      string `json:"-" gorm:"column:password_hash"`
	PasswordChangedAt string `json:"password_changed_at" gorm:"column:password_changed_at"`
}

type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

// Actor: quién hace el pedido, leído de la base (nunca del cliente ni del token).
type Actor struct {
	PersonaID      string
	CongregacionID string
	RolApp         string // publicador / coordinador / secretario / servicio
	Estado         string // ALTA / BAJA
	CongActiva     bool   // core_congregaciones.activa
	Circuito       string // core_congregaciones.circuito ('' si no tiene)
	SesionVersion  int    // core_personas.sesion_version (S5)
}

// PersonaResumen: lo mínimo que se muestra al listar personas.
// A propósito NO incluye password_hash, email ni contacto.
type PersonaResumen struct {
	ID             int    `json:"id" gorm:"column:id"`
	NombreCompleto string `json:"nombre_completo" gorm:"column:nombre_completo"`
	RolApp         string `json:"rol_app" gorm:"column:rol_app"`
	Estado         string `json:"estado" gorm:"column:estado"`
	FotoURL        string `json:"foto_url" gorm:"column:foto_url"`
	CongregacionID string `json:"congregacion_id" gorm:"column:congregacion_id"`
}

// PersonasPagina: respuesta paginada de la lista de personas.
type PersonasPagina struct {
	Total    int64            `json:"total"`
	Page     int              `json:"page"`
	Limit    int              `json:"limit"`
	Personas []PersonaResumen `json:"personas"`
}

// Modulo: un módulo de la app visto por una persona.
// nivel_acceso: 1 ver, 2 editar, 3 borrar.
type Modulo struct {
	ID          string `json:"id" gorm:"column:id"`
	Nombre      string `json:"nombre" gorm:"column:nombre"`
	Descripcion string `json:"descripcion" gorm:"column:descripcion"`
	EsComun     bool   `json:"es_comun" gorm:"column:es_comun"`
	NivelAcceso int    `json:"nivel_acceso" gorm:"column:nivel_acceso"`
}

// ModuloAdmin: un módulo visto por el superadmin en el panel de administración.
// asignaciones y anuncios dicen cuántas filas lo referencian (si hay, no se puede borrar).
type ModuloAdmin struct {
	ID           string `json:"id" gorm:"column:id"`
	Nombre       string `json:"nombre" gorm:"column:nombre"`
	Descripcion  string `json:"descripcion" gorm:"column:descripcion"`
	EsComun      bool   `json:"es_comun" gorm:"column:es_comun"`
	Activo       bool   `json:"activo" gorm:"column:activo"`
	Asignaciones int64  `json:"asignaciones" gorm:"column:asignaciones"`
	Anuncios     int64  `json:"anuncios" gorm:"column:anuncios"`
}
