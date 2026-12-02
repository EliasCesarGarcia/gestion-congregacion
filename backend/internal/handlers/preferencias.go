/**
 * ARCHIVO: preferencias.go
 * UBICACIÓN: backend/internal/handlers/preferencias.go
 * DESCRIPCIÓN: Rutas de las preferencias por cuenta (T3):
 *   GET /api/me/preferencias  -> las de la persona del token
 *   PUT /api/me/preferencias  -> guarda lo que venga (cambios parciales)
 * La persona sale SIEMPRE del token, nunca del cuerpo del pedido.
 */

package handlers

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"

	"gestion-congregacion/backend/internal/models"
	"gestion-congregacion/backend/internal/service"
)

func responderPreferencias(w http.ResponseWriter, p *models.PreferenciasUsuario) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	json.NewEncoder(w).Encode(p)
}

// GetPreferenciasHandler: devuelve las preferencias de la persona.
func GetPreferenciasHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		personaID := PersonaIDFromContext(r)

		p, err := s.GetPreferencias(personaID)
		if err != nil {
			log.Printf("❌ preferencias GET (persona %s): %v", personaID, err)
			http.Error(w, "No se pudieron obtener las preferencias", http.StatusInternalServerError)
			return
		}
		responderPreferencias(w, p)
	}
}

// GuardarPreferenciasHandler: guarda las preferencias y devuelve las que
// quedaron guardadas.
func GuardarPreferenciasHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		personaID := PersonaIDFromContext(r)

		var req models.PreferenciasEntrada
		if !leerJSONAdmin(w, r, &req) {
			return
		}

		if err := s.GuardarPreferencias(personaID, req); err != nil {
			switch {
			case errors.Is(err, service.ErrPrefVacia),
				errors.Is(err, service.ErrPrefTema),
				errors.Is(err, service.ErrPrefTamano),
				errors.Is(err, service.ErrPrefIdioma),
				errors.Is(err, service.ErrPrefNotificacion),
				errors.Is(err, service.ErrPrefExtra),
				errors.Is(err, service.ErrPersonaIDInvalid):
				http.Error(w, err.Error(), http.StatusBadRequest)
			default:
				log.Printf("❌ preferencias PUT (persona %s): %v", personaID, err)
				http.Error(w, "No se pudieron guardar las preferencias", http.StatusInternalServerError)
			}
			return
		}

		p, err := s.GetPreferencias(personaID)
		if err != nil {
			log.Printf("❌ preferencias PUT, lectura final (persona %s): %v", personaID, err)
			http.Error(w, "Se guardó, pero no se pudo leer el resultado", http.StatusInternalServerError)
			return
		}
		responderPreferencias(w, p)
	}
}
