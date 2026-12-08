/**
 * ARCHIVO: request_guards.go
 * UBICACIÓN: backend/internal/handlers/request_guards.go
 * DESCRIPCIÓN: Protecciones chicas que se aplican a las rutas protegidas.
 *
 * SoloJSONConCuerpo: un pedido que escribe (POST, PUT, PATCH, DELETE) y trae
 * cuerpo tiene que declararse application/json. Una página ajena puede mandar
 * un formulario o un texto "simple" sin avisar al navegador (text/plain,
 * form-urlencoded); este chequeo los corta con 415. Va como defensa extra:
 * la principal es el chequeo de Origin de AuthMiddleware. Un pedido SIN
 * cuerpo pasa (no hay nada que falsificar).
 */

package handlers

import (
	"net/http"
	"strings"
)

func SoloJSONConCuerpo(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodPost, http.MethodPut, http.MethodPatch, http.MethodDelete:
			// ContentLength 0 = sin cuerpo; -1 = largo desconocido (se trata como con cuerpo).
			if r.ContentLength != 0 {
				tipo := strings.ToLower(strings.TrimSpace(r.Header.Get("Content-Type")))
				if !strings.HasPrefix(tipo, "application/json") {
					http.Error(w, "Content-Type debe ser application/json", http.StatusUnsupportedMediaType)
					return
				}
			}
		}
		next.ServeHTTP(w, r)
	})
}
