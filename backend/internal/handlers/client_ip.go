/**
 * ARCHIVO: client_ip.go
 * UBICACIÓN: backend/internal/handlers/client_ip.go
 * DESCRIPCIÓN: Una sola función para saber la IP real de quien hace el pedido
 * (ClientIP). La usan el login y el escudo (ShieldMiddleware).
 *
 * POR QUÉ: antes cada uno leía CF-Connecting-IP o X-Forwarded-For tal como
 * llegaban, y un cliente puede mandar esos encabezados con el valor que
 * quiera. Así se podía (1) esquivar el límite de intentos del login, (2)
 * hacer que el escudo bloqueara la IP de otra persona y (3) disparar el modo
 * pánico mandando muchas IP inventadas.
 *
 * CÓMO FUNCIONA: cada proxy que está delante del servidor AGREGA al final de
 * X-Forwarded-For la IP de quien le habló. Lo único confiable es lo que
 * agregaron NUESTROS proxies, o sea, contando desde la derecha. La variable
 * de entorno TRUSTED_PROXY_HOPS dice cuántos proxies propios hay delante
 * (1 = se toma la última IP de la lista, 2 = la anteúltima, etc.).
 *
 *  - Con TRUSTED_PROXY_HOPS configurada: se toma esa posición contando desde
 *    la derecha. Si la lista es más corta o no es una IP válida, se usa la
 *    dirección de la conexión.
 *  - Sin configurar (modo heredado): se hace lo de antes, para no cortar el
 *    servicio. Es falsificable; hay que configurar la variable.
 *
 * PARA SABER EL VALOR: poner LOG_CLIENT_IP=true en Render; cada pedido deja en
 * el log una línea con la conexión, X-Forwarded-For y la IP elegida. Ver la
 * explicación de la sesión del 08/12 (paso a paso).
 */

package handlers

import (
	"log"
	"net"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
)

var (
	ipConfigOnce      sync.Once
	proxiesConfiables int  // 0 = no configurado (modo heredado)
	registrarIP       bool // LOG_CLIENT_IP=true
)

const largoMaximoIP = 100

func cargarConfigIP() {
	ipConfigOnce.Do(func() {
		registrarIP = os.Getenv("LOG_CLIENT_IP") == "true"

		valor := strings.TrimSpace(os.Getenv("TRUSTED_PROXY_HOPS"))
		if valor == "" {
			log.Println("⚠️ TRUSTED_PROXY_HOPS no está configurada: la IP del cliente se toma en modo heredado (un cliente puede falsificarla).")
			return
		}
		n, err := strconv.Atoi(valor)
		if err != nil || n < 1 || n > 5 {
			log.Printf("⚠️ TRUSTED_PROXY_HOPS=%q no es válida (de 1 a 5): se usa el modo heredado.", valor)
			return
		}
		proxiesConfiables = n
		log.Printf("✅ IP del cliente: se toma la posición %d contando desde la derecha de X-Forwarded-For.", n)
	})
}

// ClientIP devuelve la IP del cliente según las reglas de arriba.
func ClientIP(r *http.Request) string {
	cargarConfigIP()

	conexion, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		conexion = r.RemoteAddr
	}
	xff := r.Header.Get("X-Forwarded-For")
	cf := r.Header.Get("CF-Connecting-IP")

	var ip string
	if proxiesConfiables > 0 {
		partes := strings.Split(xff, ",")
		if xff != "" && len(partes) >= proxiesConfiables {
			ip = strings.TrimSpace(partes[len(partes)-proxiesConfiables])
		}
		if net.ParseIP(ip) == nil {
			ip = conexion
		}
	} else {
		switch {
		case cf != "":
			ip = cf
		case xff != "":
			ip = xff
		default:
			ip = conexion
		}
		if len(ip) > largoMaximoIP {
			ip = ip[:largoMaximoIP]
		}
	}

	if registrarIP {
		log.Printf("🔎 ClientIP: conexion=%q xff=%q cf=%q => ip=%q", conexion, xff, cf, ip)
	}
	return ip
}
