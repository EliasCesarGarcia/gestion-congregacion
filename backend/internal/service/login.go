/**
 * ARCHIVO: login.go
 * UBICACIÓN: backend/internal/service/login.go
 * DESCRIPCIÓN: Login endurecido (S4a). Reemplaza a Authenticate (service.go,
 * que queda sin uso).
 *
 * REGLAS:
 *  1. El usuario y la clave se validan ANTES de ir a la base (largo, UTF-8,
 *     sin caracteres de control). Lo que no cumple se trata como credenciales
 *     incorrectas, sin tocar la base.
 *  2. Máximo 10 intentos por minuto y por IP (429).
 *  3. Fallos acumulados en Redis, por IP (30 min) y por usuario (15 min). El
 *     usuario se cuenta exista o no, así la respuesta no delata cuáles existen.
 *  4. A los 3 fallos (de la IP o del usuario) se exige CAPTCHA (Turnstile).
 *  5. A los 5 fallos de un usuario, ese usuario queda bloqueado hasta que
 *     venza la ventana de 15 minutos (429).
 *  6. Si Redis no responde, se exige CAPTCHA siempre (falla cerrada).
 *  7. Siempre se compara contra un hash (el real, o uno falso si el usuario no
 *     existe) y cada intento dura al menos 400 ms: el tiempo de respuesta no
 *     dice si el usuario existe.
 *  8. Un error de la base no cuenta como clave incorrecta ni suma fallos.
 *
 * Bloqueo manual y automático: ver access_lock.go.
 * Pendiente: subir el costo de bcrypt (hoy 10, igual que las claves).
 */

package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"gestion-congregacion/backend/internal/models"

	"github.com/redis/go-redis/v9"
	"golang.org/x/crypto/bcrypt"
)

const (
	loginMaxPorMinutoIP = 10
	loginUmbralCaptcha  = 3
	loginUmbralBloqueo  = 5
	loginVentanaIP      = 30 * time.Minute
	loginVentanaUsuario = 15 * time.Minute
	loginPisoDeTiempo   = 400 * time.Millisecond
	loginMaxBytesClave  = 72 // máximo que admite bcrypt
)

var (
	// ErrLoginCredenciales: usuario o clave incorrectos (401).
	ErrLoginCredenciales = errors.New("credenciales no válidas")
	// ErrLoginCaptchaFalta: hay que resolver el CAPTCHA (403).
	ErrLoginCaptchaFalta = errors.New("falta resolver el captcha")
	// ErrLoginCaptchaInvalido: el CAPTCHA no sirvió o venció (403).
	ErrLoginCaptchaInvalido = errors.New("captcha no válido o vencido")
	// ErrLoginBloqueado: un encargado bloqueó el acceso (403).
	ErrLoginBloqueado = errors.New("acceso bloqueado")
	// ErrLoginServicio: la base u otro servicio no respondió (503).
	ErrLoginServicio = errors.New("servicio de acceso no disponible")
)

// ErrLoginEspera: demasiados intentos; hay que esperar (429).
type ErrLoginEspera struct{ Espera time.Duration }

func (e *ErrLoginEspera) Error() string {
	return "demasiados intentos: espere antes de volver a probar"
}

// loginHashFalso se calcula al arrancar, con el mismo costo que las claves
// reales, para gastar el mismo tiempo cuando el usuario no existe.
var loginHashFalso []byte

func init() {
	h, err := bcrypt.GenerateFromPassword([]byte("clave-falsa-para-igualar-tiempos"), bcrypt.DefaultCost)
	if err == nil {
		loginHashFalso = h
	}
}

// loginNormalizarUsuario: minúsculas, 3 a 40 caracteres, sin espacios ni
// caracteres de control, UTF-8 válido. El bool dice si cumple.
func loginNormalizarUsuario(crudo string) (string, bool) {
	u := strings.ToLower(strings.TrimSpace(crudo))
	if !utf8.ValidString(u) {
		return "", false
	}
	if n := utf8.RuneCountInString(u); n < 3 || n > 40 {
		return "", false
	}
	for _, r := range u {
		if unicode.IsControl(r) || unicode.IsSpace(r) {
			return "", false
		}
	}
	return u, true
}

// loginRecortar acorta un texto para el log.
func loginRecortar(s string, max int) string {
	r := []rune(s)
	if len(r) > max {
		return string(r[:max]) + "…"
	}
	return s
}

// loginIncr suma 1 a un contador y, si es nuevo, le pone vencimiento. Las dos
// cosas van en una transacción de Redis: nunca queda un contador sin vencimiento.
func (s *Service) loginIncr(clave string, ventana time.Duration) (int64, error) {
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	pipe := s.rdb.TxPipeline()
	pipe.SetNX(ctx, clave, 0, ventana)
	incr := pipe.Incr(ctx, clave)
	if _, err := pipe.Exec(ctx); err != nil {
		return 0, err
	}
	return incr.Val(), nil
}

// loginLeer devuelve el contador (0 si no existe).
func (s *Service) loginLeer(clave string) (int, error) {
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	n, err := s.rdb.Get(ctx, clave).Int()
	if errors.Is(err, redis.Nil) {
		return 0, nil
	}
	return n, err
}

// loginTTL devuelve cuánto falta para que venza un contador (0 si no se sabe).
func (s *Service) loginTTL(clave string) time.Duration {
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	d, err := s.rdb.TTL(ctx, clave).Result()
	if err != nil || d <= 0 {
		return 0
	}
	return d
}

func (s *Service) loginRegistrarFallo(ip, claveUsuario string) {
	if _, err := s.loginIncr("lg:ip:"+ip, loginVentanaIP); err != nil {
		log.Printf("⚠️ login: no se pudo anotar el fallo de la IP: %v", err)
	}
	if claveUsuario != "" {
		if _, err := s.loginIncr(claveUsuario, loginVentanaUsuario); err != nil {
			log.Printf("⚠️ login: no se pudo anotar el fallo del usuario: %v", err)
		}
	}
}

func (s *Service) loginLimpiar(claveUsuario string) {
	if claveUsuario == "" {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	s.rdb.Del(ctx, claveUsuario)
}

// loginTurnstileOK verifica el token del CAPTCHA con Cloudflare (máximo 5 s).
func loginTurnstileOK(token, ip string) bool {
	secreto := os.Getenv("TURNSTILE_SECRET_KEY")
	if secreto == "" {
		log.Println("⚠️ ALERTA SEGURIDAD: falta TURNSTILE_SECRET_KEY")
		return false
	}
	if token == "" || len(token) > 2048 {
		return false
	}
	datos := url.Values{}
	datos.Set("secret", secreto)
	datos.Set("response", token)
	if net.ParseIP(ip) != nil {
		datos.Set("remoteip", ip)
	}

	cliente := &http.Client{Timeout: 5 * time.Second}
	resp, err := cliente.PostForm("https://challenges.cloudflare.com/turnstile/v0/siteverify", datos)
	if err != nil {
		log.Println("❌ Error de red al validar el CAPTCHA:", err)
		return false
	}
	defer resp.Body.Close()

	var resultado struct {
		Success    bool     `json:"success"`
		ErrorCodes []string `json:"error-codes"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 64<<10)).Decode(&resultado); err != nil {
		log.Println("❌ Error al leer la respuesta del CAPTCHA:", err)
		return false
	}
	if !resultado.Success {
		log.Printf("🚫 CAPTCHA rechazado: %v", resultado.ErrorCodes)
		return false
	}
	return true
}

// LoginSeguro valida usuario y clave y devuelve la persona y las dos llaves.
// Cada intento dura al menos loginPisoDeTiempo.
func (s *Service) LoginSeguro(usuarioCrudo, clave, captcha, ip string) (*models.Usuario, Sesion, error) {
	inicio := time.Now()
	u, sesion, err := s.loginInterno(usuarioCrudo, clave, captcha, ip)
	if resto := loginPisoDeTiempo - time.Since(inicio); resto > 0 {
		time.Sleep(resto)
	}
	return u, sesion, err
}

func (s *Service) loginInterno(usuarioCrudo, clave, captcha, ip string) (*models.Usuario, Sesion, error) {
	usuario, formatoOK := loginNormalizarUsuario(usuarioCrudo)
	claveOK := len(clave) > 0 && len(clave) <= loginMaxBytesClave &&
		utf8.ValidString(clave) && !strings.ContainsRune(clave, 0)

	claveRedisUsuario := ""
	if formatoOK {
		claveRedisUsuario = "lg:u:" + usuario
	}
	redisFalla := false

	// 1. Tope de intentos por minuto y por IP
	n, err := s.loginIncr("lg:r:"+ip, time.Minute)
	if err != nil {
		redisFalla = true
		log.Printf("⚠️ login: Redis no responde (límite por minuto): %v", err)
	} else if n > loginMaxPorMinutoIP {
		log.Printf("⚠️ LOGIN LIMITADO: demasiados intentos por minuto desde %s", ip)
		return nil, Sesion{}, &ErrLoginEspera{Espera: time.Minute}
	}

	// 2. Fallos acumulados de la IP y del usuario
	fallosIP, errIP := s.loginLeer("lg:ip:" + ip)
	var fallosUsuario int
	var errUsuario error
	if claveRedisUsuario != "" {
		fallosUsuario, errUsuario = s.loginLeer(claveRedisUsuario)
	}
	if errIP != nil || errUsuario != nil {
		redisFalla = true
		log.Printf("⚠️ login: Redis no responde (contadores): %v %v", errIP, errUsuario)
	}

	// 3. Usuario bloqueado
	if formatoOK && fallosUsuario >= loginUmbralBloqueo {
		espera := s.loginTTL(claveRedisUsuario)
		if espera <= 0 {
			espera = loginVentanaUsuario
		}
		log.Printf("⚠️ LOGIN BLOQUEADO: usuario %q desde %s", loginRecortar(usuarioCrudo, 40), ip)
		return nil, Sesion{}, &ErrLoginEspera{Espera: espera}
	}

	// 4. CAPTCHA (también si Redis no responde)
	if redisFalla || fallosIP >= loginUmbralCaptcha || fallosUsuario >= loginUmbralCaptcha {
		if captcha == "" {
			return nil, Sesion{}, ErrLoginCaptchaFalta
		}
		if !loginTurnstileOK(captcha, ip) {
			return nil, Sesion{}, ErrLoginCaptchaInvalido
		}
	}

	// 5. Buscar a la persona (solo si lo escrito es válido)
	var u *models.Usuario
	if formatoOK && claveOK {
		var errBD error
		u, errBD = s.repo.GetUserForLoginSeguro(usuario)
		if errBD != nil {
			return nil, Sesion{}, ErrLoginServicio
		}
	}

	// 6. Comparar siempre contra un hash, para gastar el mismo tiempo
	hash := loginHashFalso
	if u != nil && u.PasswordHash != "" {
		hash = []byte(u.PasswordHash)
	}
	comparar := clave
	if !claveOK {
		comparar = "clave-no-valida"
	}
	errCmp := bcrypt.CompareHashAndPassword(hash, []byte(comparar))
	if errCmp != nil || u == nil || !formatoOK || !claveOK {
		s.loginRegistrarFallo(ip, claveRedisUsuario)
		if u != nil && claveOK {
			s.registrarFalloDeCuenta(u.PersonaID)
		}
		log.Printf("⚠️ LOGIN RECHAZADO: usuario %q desde %s", loginRecortar(usuarioCrudo, 40), ip)
		return nil, Sesion{}, ErrLoginCredenciales
	}

	// 7. Clave correcta: antes de dar las llaves, ver si el acceso está bloqueado
	if u.PersonaID == 0 {
		log.Printf("❌ login: el usuario %q no tiene persona asociada", loginRecortar(usuarioCrudo, 40))
		return nil, Sesion{}, ErrLoginServicio
	}
	manual, automatico, err := s.accesoRestringido(u.PersonaID)
	if err != nil {
		log.Printf("❌ login: no se pudo revisar el bloqueo: %v", err)
		return nil, Sesion{}, ErrLoginServicio
	}
	if manual {
		log.Printf("⚠️ LOGIN RECHAZADO: acceso bloqueado (persona %d)", u.PersonaID)
		return nil, Sesion{}, ErrLoginBloqueado
	}
	if automatico {
		s.loginRegistrarFallo(ip, claveRedisUsuario)
		return nil, Sesion{}, ErrLoginCredenciales
	}

	// 8. Entró: se limpia el contador del usuario y se emiten las llaves
	s.loginLimpiar(claveRedisUsuario)
	ctxG, cancelG := s.ctxRedis()
	defer cancelG()
	s.rdb.Del(ctxG, claveGracia(u.PersonaID))
	personaID := fmt.Sprintf("%d", u.PersonaID)
	sesion, err := s.AbrirSesion(u.ID, personaID)
	if err != nil {
		log.Printf("❌ login: no se pudo abrir la sesión: %v", err)
		return nil, Sesion{}, ErrLoginServicio
	}
	return u, sesion, nil
}
