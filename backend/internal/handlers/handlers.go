/**
 * ARCHIVO: handlers.go
 * UBICACIÓN: internal/handlers/handlers.go
 * DESCRIPCIÓN: Controladores HTTP ultra-ligeros.
 *
 * CAMBIOS (2026-12-08): el login usa ClientIP (client_ip.go) y limita el tamaño
 * del cuerpo; se quitaron los handlers del flujo viejo de recuperación de
 * cuenta y de asignar/quitar módulo (ya no están en routes.go).
 *
 * CAMBIOS (2026-12-11, S4b): GetPublicaciones responde error si falla la base y
 * admite ?limit= y ?offset=.
 *
 * CAMBIOS (seguridad, 16/12): update-profile exige current_password y responde
 * 403, 429 o 503 según el caso.
 */

package handlers

import (
	"encoding/json"
	"errors"
	"gestion-congregacion/backend/internal/service"
	"log"

	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/microcosm-cc/bluemonday"
)

// GetPublicaciones: catálogo de publicaciones (público, solo lectura).
// Admite ?limit= (por defecto y máximo 500) y ?offset=. Sigue respondiendo una lista.
func GetPublicaciones(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		pubs, err := s.GetCatalog()
		if err != nil {
			log.Printf("❌ publicaciones: %v", err)
			http.Error(w, "No se pudo obtener el catálogo", http.StatusInternalServerError)
			return
		}

		const maximo = 500
		limite := maximo
		if n, err := strconv.Atoi(r.URL.Query().Get("limit")); err == nil && n > 0 && n < maximo {
			limite = n
		}
		desde := 0
		if n, err := strconv.Atoi(r.URL.Query().Get("offset")); err == nil && n > 0 {
			desde = n
		}
		if desde > len(pubs) {
			desde = len(pubs)
		}
		hasta := desde + limite
		if hasta > len(pubs) {
			hasta = len(pubs)
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(pubs[desde:hasta])
	}
}

func LoginFinalHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Username       string `json:"username"`
			Password       string `json:"password"`
			TurnstileToken string `json:"turnstile_token"`
		}

		r.Body = http.MaxBytesReader(w, r.Body, 4096)
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "JSON inválido", http.StatusBadRequest)
			return
		}

		// IP real del cliente (no se lee a mano de los encabezados: ver client_ip.go)
		ip := ClientIP(r)

		// Llamamos al nuevo Authenticate con IP y Token
		user, accessToken, refreshToken, err := s.Authenticate(req.Username, req.Password, req.TurnstileToken, ip)

		if err != nil {
			// Si el error contiene la palabra "SISTEMA", es un error de seguridad/captcha
			if strings.Contains(err.Error(), "SISTEMA") {
				w.WriteHeader(http.StatusForbidden)
			} else {
				w.WriteHeader(http.StatusUnauthorized)
			}
			json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
			return
		}

		// La congregación tiene que estar habilitada (el superadmin queda exento)
		if !user.CongActiva && !EsSuperAdmin(strconv.Itoa(user.PersonaID)) {
			log.Printf("⚠️ LOGIN RECHAZADO: congregación no habilitada (persona %d)", user.PersonaID)
			w.WriteHeader(http.StatusForbidden)
			json.NewEncoder(w).Encode(map[string]string{"error": "CONGREGACION_INACTIVA"})
			return
		}

		// Seteamos la Cookie de Acceso (Corta)
		http.SetCookie(w, &http.Cookie{
			Name:     "auth_token",
			Value:    accessToken,
			Expires:  time.Now().Add(15 * time.Minute),
			HttpOnly: true,
			Secure:   true,
			SameSite: http.SameSiteNoneMode,
			Path:     "/",
		})

		// Seteamos la Cookie de Refresco (Larga)
		http.SetCookie(w, &http.Cookie{
			Name:     "refresh_token",
			Value:    refreshToken,
			Expires:  time.Now().Add(7 * 24 * time.Hour),
			HttpOnly: true,
			Secure:   true,
			SameSite: http.SameSiteNoneMode,
			Path:     "/",
		})

		json.NewEncoder(w).Encode(map[string]interface{}{"user": user})
	}
}

func UpdateProfileDataHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 4096)
		var req struct {
			Campo           string `json:"campo"`
			Valor           string `json:"valor"`
			CurrentPassword string `json:"current_password"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "JSON inválido", http.StatusBadRequest)
			return
		}

		// La persona sale del token, nunca del cuerpo de la petición
		personaID := PersonaIDFromContext(r)

		if err := s.UpdateProfile(personaID, req.Campo, req.Valor, req.CurrentPassword); err != nil {
			switch {
			case errors.Is(err, service.ErrCampoInvalido), errors.Is(err, service.ErrValorInvalido):
				http.Error(w, err.Error(), http.StatusBadRequest)
			case errors.Is(err, service.ErrUsernameEnUso):
				http.Error(w, err.Error(), http.StatusConflict)
			case errors.Is(err, service.ErrClaveActualIncorrecta):
				http.Error(w, "Contraseña actual incorrecta", http.StatusForbidden)
			case errors.Is(err, service.ErrDemasiadosIntentos):
				http.Error(w, err.Error(), http.StatusTooManyRequests)
			case errors.Is(err, service.ErrVerificacionClave):
				http.Error(w, err.Error(), http.StatusServiceUnavailable)
			default:
				log.Printf("❌ update-profile (persona %s, campo %s): %v", personaID, req.Campo, err)
				http.Error(w, "No se pudo guardar", http.StatusInternalServerError)
			}
			return
		}
		w.WriteHeader(http.StatusOK)
	}
}

// UploadFotoHandler: Actualiza la imagen de perfil de la persona del token
func UploadFotoHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 4096)
		var data struct {
			FotoURL string `json:"foto_url"`
		}
		if err := json.NewDecoder(r.Body).Decode(&data); err != nil {
			http.Error(w, "Error", 400)
			return
		}

		personaID := PersonaIDFromContext(r)

		if err := s.UpdateUserFoto(personaID, data.FotoURL); err != nil {
			if errors.Is(err, service.ErrFotoInvalida) {
				http.Error(w, "Foto no permitida", http.StatusBadRequest)
				return
			}
			log.Printf("❌ upload-foto (persona %s): %v", personaID, err)
			http.Error(w, "Error al guardar foto", 500)
			return
		}
		w.WriteHeader(http.StatusOK)
	}
}

// BroadcastSeguridadUpdateHandler: Lanza la difusión masiva (solo superadmins)
func BroadcastSeguridadUpdateHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 20480)
		var req struct {
			Titulo           string `json:"titulo"`
			DescripcionLarga string `json:"descripcion_larga"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "JSON inválido", 400)
			return
		}

		personaID := PersonaIDFromContext(r)

		if err := s.BroadcastSecurity(req.Titulo, req.DescripcionLarga); err != nil {
			if errors.Is(err, service.ErrValorInvalido) {
				http.Error(w, "Título o descripción no válidos (máximo 150 y 5000 caracteres)", http.StatusBadRequest)
				return
			}
			log.Printf("❌ broadcast-seguridad (persona %s): %v", personaID, err)
			http.Error(w, "Error en la difusión", 500)
			return
		}
		log.Printf("📣 broadcast-seguridad enviado por la persona %s", personaID)
		w.WriteHeader(http.StatusAccepted)
	}
}

// GetSeguridadInfoHandler: Devuelve el boletín al frontend
func GetSeguridadInfoHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		info, err := s.GetSecurityBulletin()
		if err != nil {
			http.Error(w, "No hay boletines", 404)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(info)
	}
}

/**
 * SaveSeguridadInfoHandler: Recibe y guarda nuevos boletines.
 * Mantiene la firma compatible con main.go (pide el servicio).
 */
func SaveSeguridadInfoHandler(s *service.Service) http.HandlerFunc {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 102400)
		var req struct {
			Contenido string `json:"contenido"`
		}

		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "JSON inválido", http.StatusBadRequest)
			return
		}

		// Sanitización estricta.
		// Solo permite formato de texto seguro, elimina <script>, <iframe> y eventos JS.
		p := bluemonday.StrictPolicy()
		cleanContenido := p.Sanitize(req.Contenido)

		cleanContenido = strings.TrimSpace(cleanContenido)
		if cleanContenido == "" || len(cleanContenido) > 5000 {
			http.Error(w, "Contenido no válido", http.StatusBadRequest)
			return
		}

		if err := s.AddSecurityInfo(cleanContenido); err != nil {
			log.Printf("❌ save-seguridad-info (persona %s): %v", PersonaIDFromContext(r), err)
			http.Error(w, "No se pudo guardar", http.StatusInternalServerError)
			return
		}

		w.WriteHeader(http.StatusCreated)
		json.NewEncoder(w).Encode(map[string]string{"status": "success"})
	})
}

// HandleFileUpload: Firma actualizada para ser consistente con el resto de la arquitectura
func HandleFileUpload(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Aquí irá la lógica de subida de archivos en el futuro
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(map[string]string{"status": "ready_for_upload"})
	}
}

// ChangePasswordHandler: cambio de contraseña de la persona del token.
// Exige la contraseña actual. Ignora cualquier usuario o persona que mande el cliente.
func ChangePasswordHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 4096)
		var req struct {
			CurrentPassword string `json:"current_password"`
			NewPassword     string `json:"new_password"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "JSON inválido", http.StatusBadRequest)
			return
		}

		personaID := PersonaIDFromContext(r)

		err := s.ChangePassword(personaID, req.CurrentPassword, req.NewPassword)
		switch {
		case err == nil:
			// Las demás sesiones quedan cerradas; este equipo recibe una nueva.
			actual := sesionDeContexto(r)
			if err := s.BorrarSesion(actual.sid); err != nil {
				log.Printf("⚠️ cambio de contraseña: %v", err)
			}
			if nueva, err := s.AbrirSesion(actual.sub, personaID); err != nil {
				log.Printf("⚠️ cambio de contraseña: sin sesión nueva: %v", err)
				borrarCookiesSesion(w)
			} else {
				ponerCookiesSesion(w, nueva)
			}
			w.WriteHeader(http.StatusOK)
		case errors.Is(err, service.ErrClaveActualIncorrecta):
			http.Error(w, "Contraseña actual incorrecta", http.StatusForbidden)
		case errors.Is(err, service.ErrClaveDebil):
			http.Error(w, err.Error(), http.StatusBadRequest)
		case errors.Is(err, service.ErrDemasiadosIntentos):
			http.Error(w, err.Error(), http.StatusTooManyRequests)
		case errors.Is(err, service.ErrVerificacionClave):
			http.Error(w, err.Error(), http.StatusServiceUnavailable)
		default:
			log.Printf("❌ cambio de contraseña (persona %s): %v", personaID, err)
			http.Error(w, "No se pudo cambiar la contraseña", http.StatusInternalServerError)
		}
	}
}

// esEncargadoGeneral: coordinador, secretario o servicio (ven todo su congregación).
func esEncargadoGeneral(rol string) bool {
	return rol == "coordinador" || rol == "secretario" || rol == "servicio"
}

// ListPersonasHandler: lista paginada de personas de la congregación del actor.
// Solo coordinador, secretario, servicio o superadmin. Solo el superadmin ve
// todas las congregaciones.
func ListPersonasHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		a := ActorFromContext(r)
		if a == nil {
			http.Error(w, "Sesión no válida", http.StatusUnauthorized)
			return
		}

		esSuper := EsSuperAdmin(a.PersonaID)
		if !esSuper && !esEncargadoGeneral(a.RolApp) {
			log.Printf("⚠️ personas RECHAZADO: persona '%s' con rol '%s'", a.PersonaID, a.RolApp)
			http.Error(w, "No autorizado", http.StatusForbidden)
			return
		}

		page, _ := strconv.Atoi(r.URL.Query().Get("page"))
		limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))

		res, err := s.ListPersonas(a, esSuper, r.URL.Query().Get("q"), page, limit)
		if err != nil {
			log.Printf("❌ listar personas (persona %s): %v", a.PersonaID, err)
			http.Error(w, "No se pudo obtener la lista", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(res)
	}
}

// responderErrorModulos traduce los errores del service a códigos HTTP.
func responderErrorModulos(w http.ResponseWriter, err error, accion, personaID string) {
	switch {
	case errors.Is(err, service.ErrNivelInvalido),
		errors.Is(err, service.ErrModuloComun),
		errors.Is(err, service.ErrPersonaIDInvalid),
		errors.Is(err, service.ErrModuloIDInvalido),
		errors.Is(err, service.ErrNombreModulo),
		errors.Is(err, service.ErrDescripcionModulo),
		errors.Is(err, service.ErrModuloSinCambios),
		errors.Is(err, service.ErrPuestoInvalido),
		errors.Is(err, service.ErrMotivoInvalido),
		errors.Is(err, service.ErrMotivoDatos),
		errors.Is(err, service.ErrMotivoTipoInvalido),
		errors.Is(err, service.ErrMotivoUsoInvalido),
		errors.Is(err, service.ErrMotivoSinCambios),
		errors.Is(err, service.ErrCongregacionDatos),
		errors.Is(err, service.ErrCongregacionIDInvalido),
		errors.Is(err, service.ErrCongregacionSinCambios),
		errors.Is(err, service.ErrCongregacionFiltro),
		errors.Is(err, service.ErrConfirmacionNumero),
		errors.Is(err, service.ErrPersonaDatos),
		errors.Is(err, service.ErrDetallesInvalido):
		http.Error(w, err.Error(), http.StatusBadRequest)
	case errors.Is(err, service.ErrModuloNoExiste),
		errors.Is(err, service.ErrFilaHistorialNoExiste),
		errors.Is(err, service.ErrMotivoNoExiste),
		errors.Is(err, service.ErrCongregacionNoExiste),
		errors.Is(err, service.ErrPersonaNoValida),
		errors.Is(err, service.ErrSinAsignacion):
		http.Error(w, err.Error(), http.StatusNotFound)
	case errors.Is(err, service.ErrMotivoExiste),
		errors.Is(err, service.ErrModuloExiste),
		errors.Is(err, service.ErrModuloEnUso),
		errors.Is(err, service.ErrComunConAsignacion),
		errors.Is(err, service.ErrPuestoOcupado),
		errors.Is(err, service.ErrPersonaYaTienePuesto),
		errors.Is(err, service.ErrCongregacionExiste),
		errors.Is(err, service.ErrCongregacionSinEncargados),
		errors.Is(err, service.ErrCongregacionActiva),
		errors.Is(err, service.ErrCongregacionEnUso):
		http.Error(w, err.Error(), http.StatusConflict)
	default:
		log.Printf("❌ %s (persona %s): %v", accion, personaID, err)
		http.Error(w, "No se pudo completar la operación", http.StatusInternalServerError)
	}
}

// MisModulosHandler: módulos comunes + los asignados a mí. Coordinador,
// secretario, servicio y superadmin ven todos.
func MisModulosHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		a := ActorFromContext(r)
		if a == nil {
			http.Error(w, "Sesión no válida", http.StatusUnauthorized)
			return
		}

		todos := EsSuperAdmin(a.PersonaID) || esEncargadoGeneral(a.RolApp)
		lista, err := s.MisModulos(a, todos)
		if err != nil {
			log.Printf("❌ mis-modulos (persona %s): %v", a.PersonaID, err)
			http.Error(w, "No se pudo obtener la lista", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{"modulos": lista})
	}
}

// MeHandler: devuelve quién soy según la base de datos (no según el navegador).
// El frontend lo usa solo para mostrar u ocultar pantallas; la seguridad real
// sigue en cada ruta (SuperAdminMiddleware, ActorFromContext).
func MeHandler() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		a := ActorFromContext(r)
		if a == nil {
			http.Error(w, "Sesión no válida", http.StatusUnauthorized)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		json.NewEncoder(w).Encode(map[string]interface{}{
			"rol_app":              a.RolApp,
			"es_superadmin":        EsSuperAdmin(a.PersonaID),
			"es_encargado_general": esEncargadoGeneral(a.RolApp),
			"circuito":             a.Circuito,
		})
	}
}

// --- ADMINISTRACIÓN DE MÓDULOS (solo superadmin: la ruta va dentro de SuperAdminMiddleware) ---

// leerJSONAdmin: exige Content-Type JSON, limita el tamaño y decodifica.
func leerJSONAdmin(w http.ResponseWriter, r *http.Request, destino interface{}) bool {
	if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		http.Error(w, "Content-Type debe ser application/json", http.StatusUnsupportedMediaType)
		return false
	}
	r.Body = http.MaxBytesReader(w, r.Body, 4096)
	if err := json.NewDecoder(r.Body).Decode(destino); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return false
	}
	return true
}

func ListModulosAdminHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		lista, err := s.ListModulosAdmin()
		if err != nil {
			log.Printf("❌ listar módulos admin (persona %s): %v", PersonaIDFromContext(r), err)
			http.Error(w, "No se pudo obtener la lista", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{"modulos": lista})
	}
}

func CrearModuloHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			ID          string `json:"id"`
			Nombre      string `json:"nombre"`
			Descripcion string `json:"descripcion"`
			EsComun     bool   `json:"es_comun"`
		}
		if !leerJSONAdmin(w, r, &req) {
			return
		}
		if err := s.CrearModulo(req.ID, req.Nombre, req.Descripcion, req.EsComun); err != nil {
			responderErrorModulos(w, err, "crear-modulo", PersonaIDFromContext(r))
			return
		}
		log.Printf("🧩 módulo %q creado por persona %s", req.ID, PersonaIDFromContext(r))
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	}
}

func EditarModuloHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			ID          string  `json:"id"`
			Nombre      *string `json:"nombre"`
			Descripcion *string `json:"descripcion"`
			EsComun     *bool   `json:"es_comun"`
			Activo      *bool   `json:"activo"`
		}
		if !leerJSONAdmin(w, r, &req) {
			return
		}
		if err := s.EditarModulo(req.ID, req.Nombre, req.Descripcion, req.EsComun, req.Activo); err != nil {
			responderErrorModulos(w, err, "editar-modulo", PersonaIDFromContext(r))
			return
		}
		log.Printf("🧩 módulo %q modificado por persona %s", req.ID, PersonaIDFromContext(r))
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	}
}

func EliminarModuloHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			ID string `json:"id"`
		}
		if !leerJSONAdmin(w, r, &req) {
			return
		}
		if err := s.EliminarModulo(req.ID); err != nil {
			responderErrorModulos(w, err, "eliminar-modulo", PersonaIDFromContext(r))
			return
		}
		log.Printf("🧩 módulo %q eliminado por persona %s", req.ID, PersonaIDFromContext(r))
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	}
}
