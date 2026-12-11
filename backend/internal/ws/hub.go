/**
 * ARCHIVO: hub.go
 * UBICACIÓN: Backend/internal/ws/hub.go
 * DESCRIPCIÓN: Gestiona las conexiones activas de WebSockets.
 * Permite enviar notificaciones 'Push' desde el servidor al cliente.
 *
 * CAMBIO (2026-12-11, S4b):
 *  - La conexión se abre con Conectar, que recibe la persona ya validada
 *    (sesión y Origin se controlan ANTES, en handlers.WebSocketHandler).
 *  - Límites: 3 conexiones por persona y 500 en total (429 si se pasan).
 *  - Cada conexión tiene su propia cola de salida: un cliente lento no frena
 *    al resto. Si su cola se llena, se lo desconecta.
 *  - Se leen los mensajes del cliente (con tope de 512 bytes, se descartan) y
 *    se envía un ping cada 30 s; sin respuesta en 60 s la conexión se cierra.
 *  - Cada conexión dura como máximo 15 minutos (lo que dura la sesión de
 *    acceso); después el cliente tiene que volver a conectarse.
 */

package ws

import (
	"encoding/json"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

const (
	maxConexionesTotal      = 500
	maxConexionesPorPersona = 3
	limiteLectura           = 512
	esperaPong              = 60 * time.Second
	intervaloPing           = 30 * time.Second
	esperaEscritura         = 10 * time.Second
	vidaMaxima              = 15 * time.Minute
)

// CheckOrigin devuelve true porque el Origin ya lo validó
// handlers.WebSocketHandler antes de llegar acá (la regla de gorilla por
// defecto compara con el Host y falla detrás de un proxy).
var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin:     func(r *http.Request) bool { return true },
}

type cliente struct {
	conn    *websocket.Conn
	persona string
	envio   chan []byte
	fin     chan struct{}
	unaVez  sync.Once
}

var (
	mutex      sync.Mutex
	clientes   = make(map[*cliente]struct{})
	porPersona = make(map[string]int)
	total      int
)

// reservar aparta un lugar (por persona y total) ANTES de abrir la conexión.
func reservar(persona string) bool {
	mutex.Lock()
	defer mutex.Unlock()
	if total >= maxConexionesTotal || porPersona[persona] >= maxConexionesPorPersona {
		return false
	}
	total++
	porPersona[persona]++
	return true
}

func liberar(persona string) {
	mutex.Lock()
	defer mutex.Unlock()
	total--
	porPersona[persona]--
	if porPersona[persona] <= 0 {
		delete(porPersona, persona)
	}
}

// Conectar eleva la conexión HTTP a WebSocket y la atiende hasta que se corta.
// personaID sale de la sesión validada, nunca de lo que mande el cliente.
func Conectar(w http.ResponseWriter, r *http.Request, personaID string) {
	if !reservar(personaID) {
		http.Error(w, "Demasiadas conexiones", http.StatusTooManyRequests)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		liberar(personaID) // gorilla ya respondió el error al cliente
		return
	}

	c := &cliente{
		conn:    conn,
		persona: personaID,
		envio:   make(chan []byte, 8),
		fin:     make(chan struct{}),
	}
	mutex.Lock()
	clientes[c] = struct{}{}
	mutex.Unlock()

	go c.escribir()
	c.leer() // bloquea hasta que la conexión se corta
}

// cerrar corta la conexión y libera el lugar. Se puede llamar muchas veces.
func (c *cliente) cerrar() {
	c.unaVez.Do(func() {
		close(c.fin)
		c.conn.Close()
		mutex.Lock()
		delete(clientes, c)
		mutex.Unlock()
		liberar(c.persona)
	})
}

// leer descarta lo que mande el cliente; sirve para detectar que se fue y
// para recibir sus respuestas al ping.
func (c *cliente) leer() {
	defer c.cerrar()
	c.conn.SetReadLimit(limiteLectura)
	c.conn.SetReadDeadline(time.Now().Add(esperaPong))
	c.conn.SetPongHandler(func(string) error {
		return c.conn.SetReadDeadline(time.Now().Add(esperaPong))
	})
	for {
		if _, _, err := c.conn.ReadMessage(); err != nil {
			return
		}
	}
}

// escribir es el único que escribe en la conexión (gorilla no admite dos a la vez).
func (c *cliente) escribir() {
	ping := time.NewTicker(intervaloPing)
	vida := time.NewTimer(vidaMaxima)
	defer ping.Stop()
	defer vida.Stop()
	defer c.cerrar()

	for {
		select {
		case mensaje := <-c.envio:
			c.conn.SetWriteDeadline(time.Now().Add(esperaEscritura))
			if err := c.conn.WriteMessage(websocket.TextMessage, mensaje); err != nil {
				return
			}
		case <-ping.C:
			c.conn.SetWriteDeadline(time.Now().Add(esperaEscritura))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		case <-vida.C:
			c.conn.SetWriteDeadline(time.Now().Add(esperaEscritura))
			c.conn.WriteMessage(websocket.CloseMessage,
				websocket.FormatCloseMessage(websocket.CloseNormalClosure, "renovar conexión"))
			return
		case <-c.fin:
			return
		}
	}
}

// Broadcast envía un mensaje a todos los usuarios conectados
func Broadcast(message interface{}) {
	datos, err := json.Marshal(message)
	if err != nil {
		log.Printf("❌ websocket: no se pudo armar el mensaje: %v", err)
		return
	}

	mutex.Lock()
	lista := make([]*cliente, 0, len(clientes))
	for c := range clientes {
		lista = append(lista, c)
	}
	mutex.Unlock()

	for _, c := range lista {
		select {
		case c.envio <- datos:
		default:
			// Su cola está llena: no responde, se lo desconecta.
			go c.cerrar()
		}
	}
}
