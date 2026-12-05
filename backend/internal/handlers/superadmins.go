/**
 * ARCHIVO: superadmins.go
 * UBICACIÓN: backend/internal/handlers/superadmins.go
 * DESCRIPCIÓN: Superadministradores desde el sitio (T4, parte 2).
 *
 * Rutas (todas dentro de AuthMiddleware + SuperAdminMiddleware):
 *   GET  /api/admin/superadmins           lista (titulares, vigentes, historial)
 *   POST /api/admin/superadmins/agregar   { "persona_id": 108, "detalles": "" }
 *   POST /api/admin/superadmins/quitar    { "persona_id": 108, "detalles": "" }
 *   GET  /api/admin/superadmins/persona?persona_id=108
 *        ficha completa de quien es o fue superadmin: datos de la persona
 *        (sin contraseña), su congregación y su historial de altas y bajas.
 * Agregar y quitar los puede hacer SOLO un titular (SUPERADMIN_PERSONA_IDS).
 *
 * CACHÉ: EsSuperAdmin se llama muchas veces por pedido, así que la lista de
 * superadmins de la tabla se guarda en memoria hasta 30 segundos. Al agregar o
 * quitar, el caché se vacía en el acto (en esta instancia). Si la base falla,
 * se sigue con la lista anterior hasta 5 minutos; pasado ese tiempo, solo
 * valen los titulares (falla cerrada: nunca se da permiso de más).
 */

package handlers

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"gestion-congregacion/backend/internal/service"
)

const (
	vigenciaCacheSuper   = 30 * time.Second
	toleranciaFalloSuper = 5 * time.Minute
	reintentoFalloSuper  = 5 * time.Second
)

// titularesSuperAdmin devuelve los ids de SUPERADMIN_PERSONA_IDS (sin vacíos).
func titularesSuperAdmin() []string {
	var ids []string
	for _, id := range strings.Split(os.Getenv("SUPERADMIN_PERSONA_IDS"), ",") {
		if id = strings.TrimSpace(id); id != "" {
			ids = append(ids, id)
		}
	}
	return ids
}

// esTitularSuperAdmin: la persona está en SUPERADMIN_PERSONA_IDS.
func esTitularSuperAdmin(personaID string) bool {
	if personaID == "" {
		return false
	}
	for _, id := range titularesSuperAdmin() {
		if id == personaID {
			return true
		}
	}
	return false
}

// --- Caché de los superadmins de la tabla ---

type cacheSuperAdmins struct {
	mu       sync.Mutex
	ids      map[string]struct{}
	cargado  time.Time
	cargador func() ([]string, error)
}

var cacheSuper cacheSuperAdmins

// ConfigurarSuperAdmins conecta EsSuperAdmin con la tabla. Se llama una vez al
// registrar las rutas. Sin esto, solo valen los titulares.
func ConfigurarSuperAdmins(s *service.Service) {
	cacheSuper.mu.Lock()
	defer cacheSuper.mu.Unlock()
	cacheSuper.cargador = s.SuperAdminsVigentes
	cacheSuper.ids = nil
	cacheSuper.cargado = time.Time{}
}

// invalidarCacheSuperAdmins fuerza a leer la tabla en la próxima consulta.
func invalidarCacheSuperAdmins() {
	cacheSuper.mu.Lock()
	defer cacheSuper.mu.Unlock()
	cacheSuper.cargado = time.Time{}
}

// esSuperAdminEnTabla: la persona tiene un período abierto en core_superadmins.
func esSuperAdminEnTabla(personaID string) bool {
	c := &cacheSuper
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.cargador == nil || personaID == "" {
		return false
	}

	ahora := time.Now()
	if c.ids == nil || ahora.Sub(c.cargado) > vigenciaCacheSuper {
		lista, err := c.cargador()
		if err != nil {
			log.Printf("❌ superadmins (caché): %v", err)
			if c.ids == nil || ahora.Sub(c.cargado) > toleranciaFalloSuper {
				// Sin datos recientes: nadie de la tabla pasa (solo los titulares).
				c.ids = map[string]struct{}{}
			}
			// Se vuelve a intentar en unos segundos, no en cada pedido.
			c.cargado = ahora.Add(reintentoFalloSuper - vigenciaCacheSuper)
		} else {
			nuevo := make(map[string]struct{}, len(lista))
			for _, id := range lista {
				nuevo[id] = struct{}{}
			}
			c.ids = nuevo
			c.cargado = ahora
		}
	}
	_, ok := c.ids[personaID]
	return ok
}

// --- Handlers ---

func responderErrorSuper(w http.ResponseWriter, err error, accion, personaID string) {
	switch {
	case errors.Is(err, service.ErrSuperPersonaInvalida),
		errors.Is(err, service.ErrSuperDetalles):
		http.Error(w, err.Error(), http.StatusBadRequest)
	case errors.Is(err, service.ErrSuperPersonaNoExiste),
		errors.Is(err, service.ErrSuperSinRegistro),
		errors.Is(err, service.ErrSuperNoVigente):
		http.Error(w, err.Error(), http.StatusNotFound)
	case errors.Is(err, service.ErrSuperYaEs),
		errors.Is(err, service.ErrSuperPersonaBaja),
		errors.Is(err, service.ErrSuperSinCongregacion),
		errors.Is(err, service.ErrSuperTitular):
		http.Error(w, err.Error(), http.StatusConflict)
	default:
		log.Printf("❌ %s (persona %s): %v", accion, personaID, err)
		http.Error(w, "No se pudo completar la operación", http.StatusInternalServerError)
	}
}

// ListSuperAdminsHandler: titulares, superadmins vigentes e historial. Lo ve
// cualquier superadmin; "puede_gestionar" es true solo para un titular.
func ListSuperAdminsHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		actor := PersonaIDFromContext(r)
		lista, err := s.ListSuperAdmins(titularesSuperAdmin())
		if err != nil {
			log.Printf("❌ listar superadmins (persona %s): %v", actor, err)
			http.Error(w, "No se pudo obtener la lista", http.StatusInternalServerError)
			return
		}
		lista.PuedeGestionar = esTitularSuperAdmin(actor)

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		json.NewEncoder(w).Encode(lista)
	}
}

type pedidoSuperAdmin struct {
	PersonaID int    `json:"persona_id"`
	Detalles  string `json:"detalles"`
}

// soloTitular corta el pedido si quien lo hace no es titular.
func soloTitular(w http.ResponseWriter, r *http.Request, accion string) (string, bool) {
	actor := PersonaIDFromContext(r)
	if !esTitularSuperAdmin(actor) {
		log.Printf("⚠️ %s RECHAZADO: persona '%s' no es titular", accion, actor)
		http.Error(w, "Solo un titular puede hacerlo", http.StatusForbidden)
		return "", false
	}
	return actor, true
}

func AgregarSuperAdminHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		actor, ok := soloTitular(w, r, "agregar-superadmin")
		if !ok {
			return
		}
		var req pedidoSuperAdmin
		if !leerJSONAdmin(w, r, &req) {
			return
		}
		if err := s.AgregarSuperAdmin(actor, titularesSuperAdmin(), req.PersonaID, req.Detalles); err != nil {
			responderErrorSuper(w, err, "agregar-superadmin", actor)
			return
		}
		invalidarCacheSuperAdmins()
		log.Printf("🛡️ superadmin otorgado a persona %d por persona %s", req.PersonaID, actor)
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	}
}

func QuitarSuperAdminHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		actor, ok := soloTitular(w, r, "quitar-superadmin")
		if !ok {
			return
		}
		var req pedidoSuperAdmin
		if !leerJSONAdmin(w, r, &req) {
			return
		}
		if err := s.QuitarSuperAdmin(actor, titularesSuperAdmin(), req.PersonaID, req.Detalles); err != nil {
			responderErrorSuper(w, err, "quitar-superadmin", actor)
			return
		}
		invalidarCacheSuperAdmins()
		log.Printf("🛡️ superadmin quitado a persona %d por persona %s", req.PersonaID, actor)
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	}
}

// DetalleSuperAdminHandler: ficha completa de una persona que es o fue superadmin.
func DetalleSuperAdminHandler(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		actor := PersonaIDFromContext(r)
		personaID, err := strconv.Atoi(r.URL.Query().Get("persona_id"))
		if err != nil || personaID <= 0 {
			http.Error(w, "persona_id no válido", http.StatusBadRequest)
			return
		}
		detalle, err := s.DetalleSuperAdmin(titularesSuperAdmin(), personaID)
		if err != nil {
			responderErrorSuper(w, err, "detalle-superadmin", actor)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		json.NewEncoder(w).Encode(detalle)
	}
}
