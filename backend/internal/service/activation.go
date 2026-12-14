/**
 * ARCHIVO: activation.go
 * UBICACIÓN: backend/internal/service/activation.go
 * DESCRIPCIÓN: Activación de cuentas por código (y restablecimiento).
 *
 * REGLAS:
 *  - El código lo genera coordinador, secretario o servicio de la congregación
 *    de la persona (o el superadmin). Las cuentas con cargo y las de
 *    superadmins, solo el superadmin. Nadie genera el suyo.
 *  - 12 caracteres (60 bits), vence a las 72 horas, un solo uso, uno por
 *    persona. Solo se guarda su HMAC con ACTIVATION_PEPPER.
 *  - 5 códigos fallidos por IP (y 50 en total) cada 15 minutos. Si Redis no
 *    responde, no se activa (falla cerrada).
 *  - Contraseña: 8 o más con mayúscula, número y símbolo; 12 o más para
 *    cuentas con cargo y superadmins.
 */

package service

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"fmt"
	"log"
	"os"
	"strconv"
	"strings"
	"time"

	"gestion-congregacion/backend/internal/models"
	"gestion-congregacion/backend/internal/repository"

	"golang.org/x/crypto/bcrypt"
)

const (
	codigoAlfabeto   = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
	codigoLargo      = 12
	codigoVigencia   = 72 * time.Hour
	activacionPorIP  = 5
	activacionTotal  = 50
	activacionEspera = 15 * time.Minute
	claveMinimaBase  = 8
	claveMinimaCargo = 12
)

var (
	ErrActivacionCodigo   = errors.New("código no válido o vencido")
	ErrActivacionLimite   = errors.New("demasiados intentos: espere unos minutos")
	ErrActivacionServicio = errors.New("servicio no disponible: reintente en unos instantes")
	ErrUsuarioFormato     = errors.New("el usuario debe tener de 3 a 40 caracteres, sin espacios")
	ErrAccesoSinPermiso   = errors.New("las cuentas con cargo o de superadministrador solo las gestiona un superadministrador")
	ErrAccesoPropio       = errors.New("no puede gestionar su propio acceso")
	ErrAccesoBloqueado    = errors.New("el acceso está bloqueado: primero hay que desbloquearlo")
)

// ErrUsuarioOcupado: el usuario ya existe; lleva una sugerencia libre.
type ErrUsuarioOcupado struct{ Sugerencia string }

func (e *ErrUsuarioOcupado) Error() string { return "ese usuario ya está en uso" }

// normalizarCodigo acepta minúsculas, guiones, espacios y las confusiones O/0 e I/L/1.
func normalizarCodigo(crudo string) (string, bool) {
	if len(crudo) > 64 {
		return "", false
	}
	cambios := strings.NewReplacer("-", "", " ", "", "O", "0", "I", "1", "L", "1")
	c := cambios.Replace(strings.ToUpper(strings.TrimSpace(crudo)))
	if len(c) != codigoLargo {
		return "", false
	}
	for _, r := range c {
		if !strings.ContainsRune(codigoAlfabeto, r) {
			return "", false
		}
	}
	return c, true
}

func hashCodigo(codigo string) string {
	m := hmac.New(sha256.New, []byte(os.Getenv("ACTIVATION_PEPPER")))
	m.Write([]byte(codigo))
	return hex.EncodeToString(m.Sum(nil))
}

func generarCodigo() (string, error) {
	b := make([]byte, 8)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	n := binary.BigEndian.Uint64(b)
	out := make([]byte, codigoLargo)
	for i := range out {
		out[i] = codigoAlfabeto[n&31]
		n >>= 5
	}
	return string(out), nil
}

// esSuperAdmin: titular (SUPERADMIN_PERSONA_IDS) o con período abierto.
func (s *Service) esSuperAdmin(personaID int) (bool, error) {
	if esTitular(strings.Split(os.Getenv("SUPERADMIN_PERSONA_IDS"), ","), personaID) {
		return true, nil
	}
	ids, err := s.repo.SuperAdminsVigentesIDs()
	if err != nil {
		return false, err
	}
	for _, id := range ids {
		if id == personaID {
			return true, nil
		}
	}
	return false, nil
}

// claveMinima: si no se puede saber, se exige la más larga.
func (s *Service) claveMinima(personaID int, rolApp string) int {
	super, err := s.esSuperAdmin(personaID)
	if err != nil || super || (rolApp != "" && rolApp != "publicador") {
		return claveMinimaCargo
	}
	return claveMinimaBase
}

// accesoObjetivo: la ficha de la persona (del alcance del actor) y si el actor
// puede gestionar su acceso.
func (s *Service) accesoObjetivo(a *models.Actor, esSuper bool, personaID int, exigirAlta bool) (*models.PersonaFicha, error, error) {
	ficha, err := s.fichaParaEscribir(a, esSuper, personaID, exigirAlta)
	if err != nil {
		return nil, nil, err
	}
	if strconv.Itoa(personaID) == a.PersonaID {
		return ficha, ErrAccesoPropio, nil
	}
	if esSuper {
		return ficha, nil, nil
	}
	super, err := s.esSuperAdmin(personaID)
	if err != nil {
		return nil, nil, err
	}
	if super || ficha.RolApp != "publicador" {
		return ficha, ErrAccesoSinPermiso, nil
	}
	return ficha, nil, nil
}

// EstadoDeAcceso: lo que muestra la ficha.
func (s *Service) EstadoDeAcceso(a *models.Actor, esSuper bool, personaID int) (*models.EstadoAcceso, error) {
	_, sinPermiso, err := s.accesoObjetivo(a, esSuper, personaID, false)
	if err != nil {
		return nil, err
	}
	e := &models.EstadoAcceso{PuedeGestionar: sinPermiso == nil, Bloqueos: []models.BloqueoAcceso{}, Historial: []models.BloqueoAcceso{}}
	if e.Usuario, e.TieneCuenta, err = s.repo.CuentaDePersona(personaID); err != nil {
		return nil, err
	}
	if e.InvitacionVence, err = s.repo.VenceInvitacion(personaID); err != nil {
		return nil, err
	}
	lista, err := s.repo.ListBloqueos(personaID)
	if err != nil {
		return nil, err
	}
	for _, b := range lista {
		if b.DesbloqueadoAt == nil {
			e.Bloqueos = append(e.Bloqueos, b)
		} else {
			e.Historial = append(e.Historial, b)
		}
	}
	e.Espera24h = s.enEspera24h(personaID)
	return e, nil
}

// GenerarCodigoActivacion devuelve el código (se muestra una sola vez) y su vencimiento.
func (s *Service) GenerarCodigoActivacion(a *models.Actor, esSuper bool, personaID int) (string, time.Time, error) {
	var vence time.Time
	ficha, sinPermiso, err := s.accesoObjetivo(a, esSuper, personaID, true)
	if err != nil {
		return "", vence, err
	}
	if sinPermiso != nil {
		return "", vence, sinPermiso
	}
	codigo, err := generarCodigo()
	if err != nil {
		return "", vence, err
	}
	vence = time.Now().UTC().Add(codigoVigencia)
	if err := s.repo.CrearInvitacion(personaID, ficha.CongregacionID, hashCodigo(codigo), vence, a.PersonaID); err != nil {
		if errors.Is(err, repository.ErrBloqueoManualVigente) {
			return "", vence, ErrAccesoBloqueado
		}
		return "", vence, err
	}
	return codigo[0:4] + "-" + codigo[4:8] + "-" + codigo[8:12], vence, nil
}

func (s *Service) activacionLimite(ip string) error {
	porIP, err := s.loginLeer("act:ip:" + ip)
	if err != nil {
		return ErrActivacionServicio
	}
	total, err := s.loginLeer("act:total")
	if err != nil {
		return ErrActivacionServicio
	}
	if porIP >= activacionPorIP || total >= activacionTotal {
		return ErrActivacionLimite
	}
	return nil
}

func (s *Service) activacionFallo(ip string) {
	for _, clave := range []string{"act:ip:" + ip, "act:total"} {
		if _, err := s.loginIncr(clave, activacionEspera); err != nil {
			log.Printf("⚠️ activación: no se pudo anotar el fallo: %v", err)
		}
	}
	log.Printf("⚠️ ACTIVACIÓN: código no válido desde %s", ip)
}

// invitacion valida el límite y el código y dice a quién pertenece.
func (s *Service) invitacion(codigoCrudo, ip string) (string, *models.Invitacion, error) {
	if err := s.activacionLimite(ip); err != nil {
		return "", nil, err
	}
	codigo, ok := normalizarCodigo(codigoCrudo)
	if !ok {
		s.activacionFallo(ip)
		return "", nil, ErrActivacionCodigo
	}
	hash := hashCodigo(codigo)
	inv, err := s.repo.InvitacionPorHash(hash)
	if errors.Is(err, repository.ErrInvitacionInvalida) {
		s.activacionFallo(ip)
		return "", nil, ErrActivacionCodigo
	}
	if err != nil {
		return "", nil, err
	}
	return hash, inv, nil
}

// VerificarCodigo: "Hola, ... ¿sos vos?".
func (s *Service) VerificarCodigo(codigo, ip string) (*models.DatosInvitacion, error) {
	_, inv, err := s.invitacion(codigo, ip)
	if err != nil {
		return nil, err
	}
	return &models.DatosInvitacion{
		Apellido: inv.Apellido, Nombre: inv.Nombre, Congregacion: inv.Congregacion,
		Usuario: inv.Usuario, ClaveMinima: s.claveMinima(inv.PersonaID, inv.RolApp),
	}, nil
}

// RechazarCodigo: "No soy yo" anula el código.
func (s *Service) RechazarCodigo(codigo, ip string) error {
	hash, inv, err := s.invitacion(codigo, ip)
	if err != nil {
		return err
	}
	log.Printf("⚠️ ACTIVACIÓN: código de la persona %d rechazado (\"No soy yo\") desde %s", inv.PersonaID, ip)
	if err := s.repo.AnularInvitacion(hash); err != nil && !errors.Is(err, repository.ErrInvitacionInvalida) {
		return err
	}
	return nil
}

// sugerirUsuario devuelve el primer "usuarioN" libre ("" si no encuentra).
func (s *Service) sugerirUsuario(usuario string, personaID int) string {
	base := []rune(usuario)
	if len(base) > 37 {
		base = base[:37]
	}
	for n := 2; n <= 20; n++ {
		u := fmt.Sprintf("%s%d", string(base), n)
		ocupado, err := s.repo.UsernameTakenByOther(u, strconv.Itoa(personaID))
		if err != nil {
			return ""
		}
		if !ocupado {
			return u
		}
	}
	return ""
}

// ConfirmarActivacion crea (o reemplaza) usuario y contraseña con el código.
func (s *Service) ConfirmarActivacion(codigoCrudo, usuarioCrudo, clave, ip string) (string, error) {
	hash, inv, err := s.invitacion(codigoCrudo, ip)
	if err != nil {
		return "", err
	}
	usuario, ok := loginNormalizarUsuario(usuarioCrudo)
	if !ok {
		return "", ErrUsuarioFormato
	}
	minimo := s.claveMinima(inv.PersonaID, inv.RolApp)
	if len(clave) < minimo || !claveFuerte(clave) || strings.ContainsRune(clave, 0) {
		return "", fmt.Errorf("%w: use %d caracteres o más, con mayúscula, número y símbolo", ErrClaveDebil, minimo)
	}
	claveHash, err := bcrypt.GenerateFromPassword([]byte(clave), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	personaID, err := s.repo.ConsumirInvitacion(hash, usuario, string(claveHash))
	switch {
	case errors.Is(err, repository.ErrUsuarioRepetido):
		return "", &ErrUsuarioOcupado{Sugerencia: s.sugerirUsuario(usuario, inv.PersonaID)}
	case errors.Is(err, repository.ErrInvitacionInvalida):
		return "", ErrActivacionCodigo
	case err != nil:
		return "", err
	}
	s.limpiarFallos(personaID, usuario)
	log.Printf("🔑 cuenta activada: persona %d", personaID)
	return usuario, nil
}
