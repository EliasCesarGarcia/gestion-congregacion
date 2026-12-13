/**
 * ARCHIVO: middlewares.go
 * UBICACIÓN: Backend/internal/handlers/middlewares.go
 * DESCRIPCIÓN: Interceptores de peticiones HTTP.
 * Valida el token JWT en cada solicitud protegida.
 *
 * ENDURECIMIENTO (2026-12-05): como las cookies de sesión usan SameSite=None,
 * una página ajena podría mandar un POST (por ejemplo, un formulario) con la
 * sesión de la persona. AuthMiddleware ahora rechaza (403) todo pedido que
 * escribe (POST, PUT, PATCH, DELETE) si trae un header Origin que no está en
 * ALLOWED_ORIGINS. Los navegadores mandan Origin en esos pedidos y una página
 * ajena no puede cambiarlo. Un pedido SIN Origin (Thunder Client, curl) se deja
 * pasar: no viene de una página web, así que no es un ataque de este tipo.
 *
 * S4b (2026-12-11): SecurityHeadersMiddleware agrega HSTS y, en /api/, Cache-Control:
 * no-store. origenEnLista se separó de origenPermitido, y WebSocketHandler abre el
 * canal de avisos en tiempo real solo con sesión y con un Origin de la lista.
 *
 * SUPERADMINS (2026-12-05, T4 parte 2): EsSuperAdmin ahora también mira la
 * tabla core_superadmins (con caché). Los titulares siguen saliendo de
 * SUPERADMIN_PERSONA_IDS. Ver handlers/superadmins.go.
 */

package handlers

import (
	"context"
	"errors"
	"gestion-congregacion/backend/internal/auth"
	"gestion-congregacion/backend/internal/models"
	"gestion-congregacion/backend/internal/service"
	"gestion-congregacion/backend/internal/ws"
	"log"
	"net/http"
	"os"
	"strings"

	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
)

// Añadimos cabeceras de blindaje industrial
func SecurityHeadersMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		// HSTS: el navegador usa siempre https con este servidor (los navegadores lo ignoran en http local).
		w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		// Las respuestas de la API no se guardan en caché (cada handler puede fijar la suya).
		if strings.HasPrefix(r.URL.Path, "/api/") {
			w.Header().Set("Cache-Control", "no-store")
		}

		// Si la URL empieza con /swagger, permitimos estilos e inline scripts.
		if strings.HasPrefix(r.URL.Path, "/swagger/") {
			w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://validator.swagger.io;")
		} else {
			// Blindaje total para el resto de la API
			w.Header().Set("Content-Security-Policy", "default-src 'self';")
		}

		// SEO 2026: Favorece la indexación de APIs rápidas
		w.Header().Set("X-Robots-Tag", "noindex")
		next.ServeHTTP(w, r)
	})
}

type ctxKey string

const personaIDKey ctxKey = "persona_id"
const sesionKey ctxKey = "sesion"

// sesionToken: datos de sesión firmados dentro de la llave corta (S5).
type sesionToken struct {
	sid, sub string
	ver      int
}

func sesionDeContexto(r *http.Request) sesionToken {
	v, _ := r.Context().Value(sesionKey).(sesionToken)
	return v
}

// PersonaIDFromContext devuelve el ID de persona firmado dentro del token.
// Los handlers protegidos deben usar ESTE valor y nunca el que mande el cliente.
func PersonaIDFromContext(r *http.Request) string {
	v, _ := r.Context().Value(personaIDKey).(string)
	return v
}

// normalizarOrigen deja un origen listo para comparar: sin espacios, sin barra
// final y en minúsculas.
func normalizarOrigen(o string) string {
	return strings.ToLower(strings.TrimRight(strings.TrimSpace(o), "/"))
}

// origenPermitido responde si el pedido puede seguir en cuanto al header Origin.
//   - GET, HEAD y OPTIONS (lecturas y preflight de CORS): siempre.
//   - Sin Origin: se deja pasar (no viene de una página web).
//   - Con Origin: tiene que estar en ALLOWED_ORIGINS (la misma lista de CORS).
//     "null" (por ejemplo, desde un iframe aislado) no está en la lista: se rechaza.
func origenPermitido(r *http.Request) bool {
	switch r.Method {
	case http.MethodGet, http.MethodHead, http.MethodOptions:
		return true
	}
	origen := normalizarOrigen(r.Header.Get("Origin"))
	if origen == "" {
		return true
	}
	return origenEnLista(origen)
}

// origenEnLista responde si el origen (ya normalizado) está en ALLOWED_ORIGINS.
func origenEnLista(origen string) bool {
	for _, permitido := range strings.Split(os.Getenv("ALLOWED_ORIGINS"), ",") {
		if p := normalizarOrigen(permitido); p != "" && p == origen {
			return true
		}
	}
	return false
}

func AuthMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// 0. Un pedido que escribe y viene de una página ajena se corta acá.
		if !origenPermitido(r) {
			log.Printf("⚠️ ORIGEN RECHAZADO: %s %s desde '%s'", r.Method, r.URL.Path, r.Header.Get("Origin"))
			http.Error(w, "Origen no permitido", http.StatusForbidden)
			return
		}

		// 1. Intentar obtener la cookie
		cookie, err := r.Cookie("auth_token")
		if err != nil {
			http.Error(w, "Sesión expirada o no autorizada", http.StatusUnauthorized)
			return
		}

		// 2. Validar el token
		token, err := auth.ValidarJWT(cookie.Value)
		if err != nil || !token.Valid {
			http.Error(w, "Token inválido", http.StatusUnauthorized)
			return
		}

		// 3. Solo se acepta un token de acceso (no uno de refresco) con persona
		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok || claims["typ"] != "access" {
			http.Error(w, "Token inválido", http.StatusUnauthorized)
			return
		}
		personaID, _ := claims["pid"].(string)
		if personaID == "" {
			http.Error(w, "Token inválido", http.StatusUnauthorized)
			return
		}

		// 4. Guardar la persona para los handlers
		ctx := context.WithValue(r.Context(), personaIDKey, personaID)
		sid, _ := claims["sid"].(string)
		sub, _ := claims["sub"].(string)
		ver, _ := claims["ver"].(float64)
		ctx = context.WithValue(ctx, sesionKey, sesionToken{sid: sid, sub: sub, ver: int(ver)})
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// EsSuperAdmin indica si la persona es superadmin: titular (lista
// SUPERADMIN_PERSONA_IDS, ids separados por coma, que siempre lo es) o con un
// período abierto en la tabla core_superadmins (se otorga desde el sitio; ver
// handlers/superadmins.go, que guarda un caché de 30 s). Si la variable falta
// o está vacía y la tabla no tiene a la persona, nadie lo es.
func EsSuperAdmin(personaID string) bool {
	if personaID == "" {
		return false
	}
	if esTitularSuperAdmin(personaID) {
		return true
	}
	return esSuperAdminEnTabla(personaID)
}

// SuperAdminMiddleware: deja pasar solo a los superadmins. Debe ir DENTRO de
// AuthMiddleware, porque lee la persona que ese middleware ya validó desde el
// token firmado.
func SuperAdminMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		personaID := PersonaIDFromContext(r)
		if !EsSuperAdmin(personaID) {
			log.Printf("⚠️ ADMIN RECHAZADO: persona '%s' intentó acceder a %s", personaID, r.URL.Path)
			http.Error(w, "No autorizado", http.StatusForbidden)
			return
		}
		next.ServeHTTP(w, r)
	})
}

const actorKey ctxKey = "actor"

// ActorFromContext devuelve quién hace el pedido (congregación, rol, estado),
// leído de la base por ActorMiddleware. Usar ESTE dato para los permisos.
func ActorFromContext(r *http.Request) *models.Actor {
	a, _ := r.Context().Value(actorKey).(*models.Actor)
	return a
}

// ActorMiddleware: debe ir DENTRO de AuthMiddleware (usa la persona ya validada).
// Consulta la base en cada pedido, así un cambio de rol, una baja o una
// congregación desactivada se aplican enseguida.
func ActorMiddleware(s *service.Service) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			personaID := PersonaIDFromContext(r)

			a, err := s.GetActor(personaID)
			if err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					http.Error(w, "Sesión no válida", http.StatusUnauthorized)
					return
				}
				log.Printf("❌ actor (persona %s): %v", personaID, err)
				http.Error(w, "Servicio no disponible", http.StatusServiceUnavailable)
				return
			}

			// Sesión cerrada (S5): por versión (todas) o por sid (una).
			ses := sesionDeContexto(r)
			if ses.sid == "" || ses.ver != a.SesionVersion {
				http.Error(w, "Sesión cerrada", http.StatusUnauthorized)
				return
			}
			if activa, err := s.SesionActiva(ses.sid); err != nil {
				log.Printf("⚠️ sesión: Redis no responde (%v). Se deja pasar.", err)
			} else if !activa {
				http.Error(w, "Sesión cerrada", http.StatusUnauthorized)
				return
			}

			if a.Estado != "ALTA" {
				log.Printf("⚠️ ACTOR RECHAZADO: persona '%s' con estado '%s'", personaID, a.Estado)
				http.Error(w, "Cuenta no activa", http.StatusForbidden)
				return
			}

			if !EsSuperAdmin(personaID) && (a.CongregacionID == "" || !a.CongActiva) {
				log.Printf("⚠️ ACTOR RECHAZADO: persona '%s' sin congregación activa", personaID)
				http.Error(w, "Congregación no activa", http.StatusForbidden)
				return
			}

			ctx := context.WithValue(r.Context(), actorKey, a)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// WebSocketHandler abre el canal de avisos en tiempo real. Va DENTRO de
// `protegida` (sesión válida y actor en ALTA) y solo por GET. A diferencia de
// los pedidos que escriben, acá se EXIGE el header Origin y que esté en
// ALLOWED_ORIGINS: un navegador siempre lo manda en un WebSocket, y una página
// ajena no puede cambiarlo. La persona sale de la sesión, nunca del cliente.
func WebSocketHandler() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		origen := normalizarOrigen(r.Header.Get("Origin"))
		if origen == "" || !origenEnLista(origen) {
			log.Printf("⚠️ WEBSOCKET RECHAZADO: persona '%s' desde origen '%s'", PersonaIDFromContext(r), r.Header.Get("Origin"))
			http.Error(w, "Origen no permitido", http.StatusForbidden)
			return
		}
		ws.Conectar(w, r, PersonaIDFromContext(r))
	}
}
