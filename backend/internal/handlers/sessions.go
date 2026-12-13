/**
 * ARCHIVO: sessions.go
 * UBICACIÓN: backend/internal/handlers/sessions.go
 * DESCRIPCIÓN: Cookies de sesión, renovación y cierre (S5).
 */

package handlers

import (
	"errors"
	"log"
	"net/http"
	"time"

	"gestion-congregacion/backend/internal/service"
)

const (
	cookieAcceso = "auth_token"
	cookieLarga  = "rt"
	// La cookie larga solo viaja a /api/refresh y /api/refresh/logout.
	rutaLarga = "/api/refresh"
)

func ponerCookie(w http.ResponseWriter, nombre, valor, ruta string, vence time.Time) {
	c := &http.Cookie{Name: nombre, Value: valor, Path: ruta, Expires: vence,
		HttpOnly: true, Secure: true, SameSite: http.SameSiteNoneMode}
	if valor == "" {
		c.MaxAge = -1
	}
	http.SetCookie(w, c)
}

func ponerCookiesSesion(w http.ResponseWriter, s service.Sesion) {
	ponerCookie(w, cookieAcceso, s.Acceso, "/", time.Now().Add(service.DuracionAcceso))
	if s.Larga != "" {
		ponerCookie(w, cookieLarga, s.Larga, rutaLarga, s.VenceLarga)
		ponerCookie(w, "refresh_token", "", "/", time.Unix(0, 0)) // cookie vieja
	}
}

func borrarCookiesSesion(w http.ResponseWriter) {
	ponerCookie(w, cookieAcceso, "", "/", time.Unix(0, 0))
	ponerCookie(w, cookieLarga, "", rutaLarga, time.Unix(0, 0))
	ponerCookie(w, "refresh_token", "", "/", time.Unix(0, 0))
}

// RefreshSesionHandler: POST /api/refresh
func RefreshSesionHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !origenPermitido(r) {
			http.Error(w, "Origen no permitido", http.StatusForbidden)
			return
		}
		c, err := r.Cookie(cookieLarga)
		if err != nil {
			http.Error(w, "Sesión expirada", http.StatusUnauthorized)
			return
		}
		sesion, err := s.RenovarSesion(c.Value)
		if errors.Is(err, service.ErrSesionInvalida) {
			borrarCookiesSesion(w)
			http.Error(w, "Sesión expirada", http.StatusUnauthorized)
			return
		}
		if err != nil {
			log.Printf("❌ refresh: %v", err)
			http.Error(w, "Servicio no disponible", http.StatusServiceUnavailable)
			return
		}
		ponerCookiesSesion(w, sesion)
		w.WriteHeader(http.StatusOK)
	}
}

// LogoutSesionHandler: POST /api/refresh/logout (este dispositivo)
func LogoutSesionHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !origenPermitido(r) {
			http.Error(w, "Origen no permitido", http.StatusForbidden)
			return
		}
		borrarCookiesSesion(w)
		if c, err := r.Cookie(cookieLarga); err == nil {
			if err := s.CerrarSesionPorLlave(c.Value); err != nil {
				log.Printf("❌ logout: %v", err)
				http.Error(w, "No se pudo cerrar la sesión en el servidor", http.StatusServiceUnavailable)
				return
			}
		}
		w.WriteHeader(http.StatusOK)
	}
}

// LogoutTodasHandler: POST /api/logout-all (todos los dispositivos)
func LogoutTodasHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		pid := PersonaIDFromContext(r)
		if err := s.CerrarTodasLasSesiones(pid); err != nil {
			log.Printf("❌ logout-all (persona %s): %v", pid, err)
			http.Error(w, "No se pudieron cerrar las sesiones", http.StatusInternalServerError)
			return
		}
		borrarCookiesSesion(w)
		w.WriteHeader(http.StatusOK)
	}
}
