/**
 * ARCHIVO: login.go
 * UBICACIÓN: backend/internal/handlers/login.go
 * DESCRIPCIÓN: Handler del login endurecido (POST /api/login-final).
 * Reemplaza a LoginFinalHandler (handlers.go, que queda sin uso).
 *
 * Antes de llamar al servicio: rechaza un Origin no permitido (403), exige
 * Content-Type JSON (415) y limita el cuerpo a 4 KB. Todas las respuestas son
 * JSON, con { "error": "..." } si algo falla, y llevan Cache-Control: no-store.
 * Los códigos y textos son los que ya entiende LoginPage.jsx.
 */

package handlers

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"gestion-congregacion/backend/internal/service"
)

func escribirErrorLogin(w http.ResponseWriter, estado int, mensaje string) {
	w.WriteHeader(estado)
	json.NewEncoder(w).Encode(map[string]string{"error": mensaje})
}

func responderErrorLogin(w http.ResponseWriter, err error) {
	var espera *service.ErrLoginEspera
	switch {
	case errors.Is(err, service.ErrLoginCredenciales):
		escribirErrorLogin(w, http.StatusUnauthorized, "el usuario o la contraseña no son correctos")
	case errors.Is(err, service.ErrLoginCaptchaFalta):
		escribirErrorLogin(w, http.StatusForbidden, "SISTEMA: Comportamiento sospechoso. Resuelva el CAPTCHA.")
	case errors.Is(err, service.ErrLoginCaptchaInvalido):
		escribirErrorLogin(w, http.StatusForbidden, "SISTEMA: CAPTCHA no válido o expirado.")
	case errors.As(err, &espera):
		segundos := int(espera.Espera.Seconds())
		if segundos < 1 {
			segundos = 1
		}
		w.Header().Set("Retry-After", strconv.Itoa(segundos))
		escribirErrorLogin(w, http.StatusTooManyRequests, "SISTEMA: Demasiados intentos. Espere unos minutos.")
	default:
		escribirErrorLogin(w, http.StatusServiceUnavailable, "Servicio no disponible. Reintente en unos instantes.")
	}
}

func ponerCookiesSesion(w http.ResponseWriter, acceso, refresco string) {
	http.SetCookie(w, &http.Cookie{
		Name:     "auth_token",
		Value:    acceso,
		Expires:  time.Now().Add(15 * time.Minute),
		HttpOnly: true,
		Secure:   true,
		SameSite: http.SameSiteNoneMode,
		Path:     "/",
	})
	http.SetCookie(w, &http.Cookie{
		Name:     "refresh_token",
		Value:    refresco,
		Expires:  time.Now().Add(7 * 24 * time.Hour),
		HttpOnly: true,
		Secure:   true,
		SameSite: http.SameSiteNoneMode,
		Path:     "/",
	})
}

// LoginSeguroHandler: POST /api/login-final
func LoginSeguroHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")

		if !origenPermitido(r) {
			log.Printf("⚠️ LOGIN RECHAZADO: origen no permitido %q", r.Header.Get("Origin"))
			escribirErrorLogin(w, http.StatusForbidden, "Origen no permitido")
			return
		}

		tipo := strings.ToLower(strings.TrimSpace(r.Header.Get("Content-Type")))
		if !strings.HasPrefix(tipo, "application/json") {
			escribirErrorLogin(w, http.StatusUnsupportedMediaType, "Content-Type debe ser application/json")
			return
		}

		var req struct {
			Username       string `json:"username"`
			Password       string `json:"password"`
			TurnstileToken string `json:"turnstile_token"`
		}
		r.Body = http.MaxBytesReader(w, r.Body, 4096)
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			escribirErrorLogin(w, http.StatusBadRequest, "JSON inválido")
			return
		}

		// IP real del cliente (ver client_ip.go)
		ip := ClientIP(r)

		user, acceso, refresco, err := s.LoginSeguro(req.Username, req.Password, req.TurnstileToken, ip)
		if err != nil {
			responderErrorLogin(w, err)
			return
		}

		// La congregación tiene que estar habilitada (el superadmin queda exento)
		if !user.CongActiva && !EsSuperAdmin(strconv.Itoa(user.PersonaID)) {
			log.Printf("⚠️ LOGIN RECHAZADO: congregación no habilitada (persona %d)", user.PersonaID)
			escribirErrorLogin(w, http.StatusForbidden, "CONGREGACION_INACTIVA")
			return
		}

		ponerCookiesSesion(w, acceso, refresco)
		json.NewEncoder(w).Encode(map[string]interface{}{"user": user})
	}
}