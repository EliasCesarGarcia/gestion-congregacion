/**
 * ARCHIVO: recover.go
 * UBICACIÓN: backend/internal/handlers/recover.go
 * DESCRIPCIÓN: Red de seguridad global (S4b). Si un handler tiene un error
 * inesperado (panic), la persona recibe un 500 genérico y el detalle queda
 * SOLO en el log del servidor. Go ya evita que un panic tire el servidor
 * entero; lo que agrega esto es una respuesta limpia (sin cortar la conexión)
 * y el registro del error con su origen.
 */

package handlers

import (
	"log"
	"net/http"
	"runtime/debug"
)

func RecoverMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if rec := recover(); rec != nil {
				// Esta señal es la forma normal de cortar un pedido: se deja seguir.
				if rec == http.ErrAbortHandler {
					panic(rec)
				}
				log.Printf("❌ ERROR INESPERADO en %s %s: %v\n%s", r.Method, r.URL.Path, rec, debug.Stack())
				http.Error(w, "Error interno", http.StatusInternalServerError)
			}
		}()
		next.ServeHTTP(w, r)
	})
}
