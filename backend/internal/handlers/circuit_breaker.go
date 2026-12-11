/**
 * ARCHIVO: circuit_breaker.go
 * UBICACIÓN: backend/internal/handlers/circuit_breaker.go
 * DESCRIPCIÓN: Middleware que consulta al paquete monitor para bloquear tráfico.
 *
 * CAMBIO (2026-12-11, S4b): el mensaje ya no dice "fallos en DB": no hay que
 * contarle a quien llama qué parte del sistema está fallando.
 */

package handlers

import (
	"gestion-congregacion/backend/internal/monitor"
	"net/http"
)

func CircuitBreakerMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if monitor.IsCircuitOpen() {
			w.Header().Set("Retry-After", "30")
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusServiceUnavailable)
			w.Write([]byte(`{"error": "Servicio temporalmente no disponible. Reintente en 30 segundos."}`))
			return
		}
		next.ServeHTTP(w, r)
	})
}
