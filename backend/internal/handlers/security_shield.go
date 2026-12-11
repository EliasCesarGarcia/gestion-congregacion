/**
 * ARCHIVO: security_shield.go
 * UBICACIÓN: backend/internal/handlers/security_shield.go
 * DESCRIPCIÓN: Escudo de entrada: lista negra, modo pánico, detección de
 * botnets y límite de pedidos por IP.
 *
 * CAMBIO (2026-12-08): la IP ya no se lee a mano de los encabezados (un
 * cliente podía inventarla y hacer bloquear a otra persona o disparar el modo
 * pánico). Ahora sale de ClientIP (client_ip.go).
 *
 * CAMBIO (2026-12-11, S4b):
 *  - Usa el MISMO cliente de Redis que main.go (ConfigurarEscudo). Se fue el
 *    init() que creaba un segundo cliente.
 *  - El pedido que pasa el límite recibe solo 429 (con Retry-After). A la lista
 *    negra se entra recién tras 3 excesos (en 3 minutos distintos) dentro de
 *    10 minutos, y por 1 hora (antes: 24 horas desde el primer exceso, y sin
 *    vencimiento mientras el servidor siguiera encendido).
 *  - La lista negra se guarda en Redis (con vencimiento) y se lee de ahí; la
 *    memoria local es solo una copia corta para no consultar Redis de más.
 *  - Todas las consultas a Redis de un pedido van en un solo viaje.
 *  - Si Redis no responde, el escudo DEJA PASAR el pedido (decisión tomada: es
 *    preferible que el sitio siga funcionando a que se caiga por Redis). El
 *    aviso en el log sale como máximo una vez cada 30 segundos.
 *  - Variables opcionales del .env (para pruebas): MAX_REQUESTS_PER_MINUTE
 *    (por defecto 100) y BLACKLIST_MINUTES (por defecto 60). Siempre con el
 *    formato NOMBRE=valor, sin espacios.
 */

package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/redis/go-redis/v9"
)

var (
	ctxRdb = context.Background()
	rdb    *redis.Client // lo asigna ConfigurarEscudo (desde main.go)

	localBlacklist sync.Map // ip -> time.Time (hasta cuándo se la bloquea)
	panicMode      bool
	panicMutex     sync.RWMutex

	configEscudoOnce   sync.Once
	limitePorMinuto    int64 = MaxRequestsPerMinute
	duracionListaNegra       = time.Hour

	ultimoAvisoRedis int64 // segundo Unix del último aviso de Redis caído
)

const (
	MaxRequestsPerMinute = 100  // valor por defecto del límite por IP
	GlobalPanicThreshold = 1000 // 1000 IPs distintas detectadas

	excesosParaListaNegra = 3                // excesos que llevan a la lista negra
	ventanaExcesos        = 10 * time.Minute // en cuánto tiempo se cuentan
	copiaLocalListaNegra  = time.Minute      // cuánto se recuerda una IP que Redis dijo bloqueada
)

// ConfigurarEscudo conecta el escudo con el cliente de Redis de main.go y lee
// la configuración opcional. Se llama una vez al arrancar, antes de atender.
func ConfigurarEscudo(cliente *redis.Client) {
	rdb = cliente
	cargarConfigEscudo()
}

func cargarConfigEscudo() {
	configEscudoOnce.Do(func() {
		if v := strings.TrimSpace(os.Getenv("MAX_REQUESTS_PER_MINUTE")); v != "" {
			n, err := strconv.Atoi(v)
			if err != nil || n < 1 || n > 10000 {
				log.Printf("⚠️ MAX_REQUESTS_PER_MINUTE=%q no es válida (1 a 10000): se usa %d.", v, MaxRequestsPerMinute)
			} else {
				limitePorMinuto = int64(n)
			}
		}
		if v := strings.TrimSpace(os.Getenv("BLACKLIST_MINUTES")); v != "" {
			n, err := strconv.Atoi(v)
			if err != nil || n < 1 || n > 1440 {
				log.Printf("⚠️ BLACKLIST_MINUTES=%q no es válida (1 a 1440): se usa 60.", v)
			} else {
				duracionListaNegra = time.Duration(n) * time.Minute
			}
		}
		log.Printf("🛡️ Escudo: límite %d pedidos por minuto por IP; lista negra de %v tras %d excesos.",
			limitePorMinuto, duracionListaNegra, excesosParaListaNegra)
	})
}

// avisarRedis deja en el log que Redis falló, como máximo una vez cada 30 s.
func avisarRedis(err error) {
	ahora := time.Now().Unix()
	if ahora-atomic.LoadInt64(&ultimoAvisoRedis) < 30 {
		return
	}
	atomic.StoreInt64(&ultimoAvisoRedis, ahora)
	log.Printf("⚠️ Escudo: Redis no responde (%v). Se deja pasar el pedido: el límite no se aplica mientras tanto.", err)
}

// enListaNegraLocal: copia en memoria de la lista negra, con vencimiento.
func enListaNegraLocal(ip string) bool {
	v, ok := localBlacklist.Load(ip)
	if !ok {
		return false
	}
	hasta, _ := v.(time.Time)
	if time.Now().Before(hasta) {
		return true
	}
	localBlacklist.Delete(ip)
	return false
}

// lecturaEscudo: lo que Redis dice de este pedido.
type lecturaEscudo struct {
	enListaNegra bool
	pedidos      int64 // pedidos de esta IP en el minuto actual
	ipsUnicas    int64 // IPs distintas en el segundo actual
}

// consultarRedis hace TODAS las consultas del pedido en un solo viaje.
// El contador del minuto lleva el minuto en el nombre de la clave: así nunca
// queda una clave sin vencimiento, aunque el servidor se corte a la mitad.
func consultarRedis(ip string) (lecturaEscudo, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 150*time.Millisecond)
	defer cancel()

	ahora := time.Now().Unix()
	claveUnicas := fmt.Sprintf("unique_ips:%d", ahora)
	claveLimite := fmt.Sprintf("limit:%s:%d", ip, ahora/60)

	pipe := rdb.Pipeline()
	existe := pipe.Exists(ctx, "blacklist:"+ip)
	pipe.PFAdd(ctx, claveUnicas, ip)
	pipe.Expire(ctx, claveUnicas, 5*time.Second)
	unicas := pipe.PFCount(ctx, claveUnicas)
	pedidos := pipe.Incr(ctx, claveLimite)
	pipe.Expire(ctx, claveLimite, 2*time.Minute)
	if _, err := pipe.Exec(ctx); err != nil {
		return lecturaEscudo{}, err
	}
	return lecturaEscudo{
		enListaNegra: existe.Val() > 0,
		pedidos:      pedidos.Val(),
		ipsUnicas:    unicas.Val(),
	}, nil
}

// registrarExceso suma un exceso a la IP y, si llega al máximo dentro de la
// ventana, la manda a la lista negra (Redis con vencimiento + copia local).
// Se llama una sola vez por minuto y por IP (en el primer pedido que pasa el límite).
func registrarExceso(ip string) {
	ctx, cancel := context.WithTimeout(context.Background(), 500*time.Millisecond)
	defer cancel()

	clave := "strikes:" + ip
	pipe := rdb.Pipeline()
	excesos := pipe.Incr(ctx, clave)
	pipe.Expire(ctx, clave, ventanaExcesos)
	if _, err := pipe.Exec(ctx); err != nil {
		avisarRedis(err)
		return
	}
	if excesos.Val() < excesosParaListaNegra {
		return
	}
	if err := rdb.Set(ctx, "blacklist:"+ip, "1", duracionListaNegra).Err(); err != nil {
		avisarRedis(err)
	}
	rdb.Del(ctx, clave)
	localBlacklist.Store(ip, time.Now().Add(duracionListaNegra))
	log.Printf("🚫 Escudo: IP %s a la lista negra por %v (excesos repetidos).", ip, duracionListaNegra)
}

func ShieldMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// 1. IP REAL (ver client_ip.go)
		ip := ClientIP(r)

		// 2. LISTA NEGRA (copia local; la de Redis se mira en el paso 5)
		if enListaNegraLocal(ip) {
			w.WriteHeader(http.StatusForbidden)
			return
		}

		// 3. MODO PÁNICO GLOBAL (filtro rápido)
		panicMutex.RLock()
		enPanico := panicMode
		panicMutex.RUnlock()
		if enPanico {
			w.Header().Set("Retry-After", "30")
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}

		// 4. Sin Redis conectado (no debería pasar): se deja pasar.
		if rdb == nil {
			next.ServeHTTP(w, r)
			return
		}

		// 5. Una sola consulta a Redis: lista negra, IPs únicas y pedidos del minuto.
		lectura, err := consultarRedis(ip)
		if err != nil {
			avisarRedis(err)
			next.ServeHTTP(w, r)
			return
		}

		if lectura.enListaNegra {
			localBlacklist.Store(ip, time.Now().Add(copiaLocalListaNegra))
			w.WriteHeader(http.StatusForbidden)
			return
		}

		// 6. DETECCIÓN DE BOTNETS: IPs únicas en el último segundo
		if lectura.ipsUnicas > GlobalPanicThreshold {
			activatePanicMode(ip, lectura.ipsUnicas)
		}

		// 7. RATE LIMIT POR IP: solo 429; la lista negra llega con excesos repetidos
		if lectura.pedidos > limitePorMinuto {
			if lectura.pedidos == limitePorMinuto+1 {
				registrarExceso(ip)
			}
			w.Header().Set("Retry-After", "60")
			http.Error(w, "Demasiados pedidos. Esperá un minuto.", http.StatusTooManyRequests)
			return
		}

		next.ServeHTTP(w, r)
	})
}

// Envía la alerta visual al equipo de infraestructura
func notifyInfraTeam(ipAtacante string, totalIPs int64) {
	webhookURL := os.Getenv("INFRA_ALERTA_WEBHOOK")
	if webhookURL == "" {
		return
	}

	payload := map[string]interface{}{
		"content": "🚨 **ALERTA DE SEGURIDAD CRÍTICA** 🚨",
		"embeds": []map[string]interface{}{
			{
				"title":       "Modo Pánico Activado",
				"description": "Se ha detectado un ataque coordinado (Botnet) y el servidor ha entrado en modo de autoprotección.",
				"color":       15158332,
				"fields": []map[string]interface{}{
					{"name": "IP que disparó el umbral", "value": ipAtacante, "inline": true},
					{"name": "IPs Únicas (ventana actual)", "value": fmt.Sprintf("%d", totalIPs), "inline": true},
					{"name": "Acción", "value": "Tráfico global bloqueado por 30s", "inline": false},
				},
				"timestamp": time.Now().Format(time.RFC3339),
			},
		},
	}

	body, _ := json.Marshal(payload)
	client := &http.Client{Timeout: 5 * time.Second}
	client.Post(webhookURL, "application/json", bytes.NewBuffer(body))
}

func activatePanicMode(ipAtacante string, totalIPs int64) {
	panicMutex.Lock()
	if !panicMode {
		panicMode = true
		fmt.Printf("🚨 [ALERTA] MODO PÁNICO ACTIVADO por IP: %s (IPs únicas: %d)\n", ipAtacante, totalIPs)

		go notifyInfraTeam(ipAtacante, totalIPs)

		time.AfterFunc(30*time.Second, func() {
			panicMutex.Lock()
			panicMode = false
			fmt.Println("✅ Modo Pánico desactivado automáticamente. Reanudando tráfico.")
			panicMutex.Unlock()
		})
	}
	panicMutex.Unlock()
}
