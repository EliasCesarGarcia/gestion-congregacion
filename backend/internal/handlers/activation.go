/**
 * ARCHIVO: activation.go
 * UBICACIÓN: backend/internal/handlers/activation.go
 * DESCRIPCIÓN: Activación por código y bloqueo de acceso.
 *
 *  Públicas (POST, JSON, hasta 4 KB, origen permitido):
 *   - /api/activar/verificar  { codigo }
 *   - /api/activar/rechazar   { codigo }              ("No soy yo")
 *   - /api/activar/confirmar  { codigo, usuario, clave }
 *  Errores como { "error": "..." }. Nunca 401: el frontend lo tomaría como
 *  sesión vencida.
 *
 *  Encargados y superadmin:
 *   - GET  /api/personas/acceso?id=
 *   - POST /api/personas/acceso/codigo       { id }
 *   - POST /api/personas/acceso/bloquear     { id, motivo_id, detalles? }
 *   - POST /api/personas/acceso/desbloquear  { id, detalles? }
 */

package handlers

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"gestion-congregacion/backend/internal/models"
	"gestion-congregacion/backend/internal/service"
)

type pedidoActivacion struct {
	Codigo  string `json:"codigo"`
	Usuario string `json:"usuario"`
	Clave   string `json:"clave"`
}

func leerActivacion(w http.ResponseWriter, r *http.Request) (pedidoActivacion, bool) {
	var req pedidoActivacion
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	if !origenPermitido(r) {
		escribirErrorLogin(w, http.StatusForbidden, "Origen no permitido")
		return req, false
	}
	if !strings.HasPrefix(strings.ToLower(r.Header.Get("Content-Type")), "application/json") {
		escribirErrorLogin(w, http.StatusUnsupportedMediaType, "Content-Type debe ser application/json")
		return req, false
	}
	r.Body = http.MaxBytesReader(w, r.Body, 4096)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		escribirErrorLogin(w, http.StatusBadRequest, "JSON inválido")
		return req, false
	}
	return req, true
}

func responderErrorActivacion(w http.ResponseWriter, err error) {
	var ocupado *service.ErrUsuarioOcupado
	switch {
	case errors.As(err, &ocupado):
		w.WriteHeader(http.StatusConflict)
		json.NewEncoder(w).Encode(map[string]string{"error": ocupado.Error(), "sugerencia": ocupado.Sugerencia})
	case errors.Is(err, service.ErrActivacionCodigo),
		errors.Is(err, service.ErrUsuarioFormato),
		errors.Is(err, service.ErrClaveDebil):
		escribirErrorLogin(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, service.ErrActivacionLimite):
		w.Header().Set("Retry-After", "900")
		escribirErrorLogin(w, http.StatusTooManyRequests, err.Error())
	default:
		log.Printf("❌ activación: %v", err)
		escribirErrorLogin(w, http.StatusServiceUnavailable, service.ErrActivacionServicio.Error())
	}
}

func VerificarActivacionHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		req, ok := leerActivacion(w, r)
		if !ok {
			return
		}
		datos, err := s.VerificarCodigo(req.Codigo, ClientIP(r))
		if err != nil {
			responderErrorActivacion(w, err)
			return
		}
		json.NewEncoder(w).Encode(datos)
	}
}

func RechazarActivacionHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		req, ok := leerActivacion(w, r)
		if !ok {
			return
		}
		if err := s.RechazarCodigo(req.Codigo, ClientIP(r)); err != nil {
			responderErrorActivacion(w, err)
			return
		}
		json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	}
}

func ConfirmarActivacionHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		req, ok := leerActivacion(w, r)
		if !ok {
			return
		}
		usuario, err := s.ConfirmarActivacion(req.Codigo, req.Usuario, req.Clave, ClientIP(r))
		if err != nil {
			responderErrorActivacion(w, err)
			return
		}
		json.NewEncoder(w).Encode(map[string]string{"status": "ok", "usuario": usuario})
	}
}

// --- Encargados ---

func responderErrorAcceso(w http.ResponseWriter, err error, accion string, a *models.Actor) {
	switch {
	case errors.Is(err, service.ErrAccesoSinPermiso), errors.Is(err, service.ErrAccesoPropio):
		http.Error(w, err.Error(), http.StatusForbidden)
	case errors.Is(err, service.ErrAccesoBloqueado):
		http.Error(w, err.Error(), http.StatusConflict)
	default:
		responderErrorPersonas(w, err, accion, a.PersonaID)
	}
}

type pedidoAcceso struct {
	ID       int    `json:"id"`
	MotivoID int64  `json:"motivo_id"`
	Detalles string `json:"detalles"`
}

func EstadoAccesoHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		a, esSuper, ok := actorEncargadoPersonas(w, r, "estado-acceso")
		if !ok {
			return
		}
		res, err := s.EstadoDeAcceso(a, esSuper, enteroDeQuery(r, "id"))
		if err != nil {
			responderErrorAcceso(w, err, "estado-acceso", a)
			return
		}
		responderJSONPersonas(w, res)
	}
}

func GenerarCodigoHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		a, esSuper, ok := actorEncargadoPersonas(w, r, "codigo-activacion")
		if !ok {
			return
		}
		var req pedidoAcceso
		if !leerJSONPersonas(w, r, &req) {
			return
		}
		codigo, vence, err := s.GenerarCodigoActivacion(a, esSuper, req.ID)
		if err != nil {
			responderErrorAcceso(w, err, "codigo-activacion", a)
			return
		}
		// El código nunca se escribe en el log.
		log.Printf("🔑 código de activación de la persona %d generado por persona %s", req.ID, a.PersonaID)
		responderJSONPersonas(w, map[string]string{"codigo": codigo, "vence": vence.Format(time.RFC3339)})
	}
}

func BloquearAccesoHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		a, esSuper, ok := actorEncargadoPersonas(w, r, "bloquear-acceso")
		if !ok {
			return
		}
		var req pedidoAcceso
		if !leerJSONPersonas(w, r, &req) {
			return
		}
		if err := s.BloquearAcceso(a, esSuper, req.ID, req.MotivoID, req.Detalles); err != nil {
			responderErrorAcceso(w, err, "bloquear-acceso", a)
			return
		}
		log.Printf("🚫 acceso de la persona %d bloqueado por persona %s", req.ID, a.PersonaID)
		responderJSONPersonas(w, map[string]string{"status": "ok"})
	}
}

func DesbloquearAccesoHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		a, esSuper, ok := actorEncargadoPersonas(w, r, "desbloquear-acceso")
		if !ok {
			return
		}
		var req pedidoAcceso
		if !leerJSONPersonas(w, r, &req) {
			return
		}
		if err := s.DesbloquearAcceso(a, esSuper, req.ID, req.Detalles); err != nil {
			responderErrorAcceso(w, err, "desbloquear-acceso", a)
			return
		}
		log.Printf("✅ acceso de la persona %d desbloqueado por persona %s", req.ID, a.PersonaID)
		responderJSONPersonas(w, map[string]string{"status": "ok"})
	}
}
