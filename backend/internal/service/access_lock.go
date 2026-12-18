/**
 * ARCHIVO: access_lock.go
 * UBICACIÓN: backend/internal/service/access_lock.go
 * DESCRIPCIÓN: Bloqueo y desbloqueo del acceso.
 *
 *  - Manual: lo pone un encargado, con motivo (uso personas.bloqueo). Cierra
 *    las sesiones. Solo al escribir la contraseña correcta se avisa que está
 *    bloqueada.
 *  - Automático: a los 10 fallos en 24 horas. Responde igual que una clave
 *    equivocada (así no sirve para comprobar claves). No cierra sesiones.
 *  - Al desbloquear quedan 3 intentos; si fallan, 24 horas de espera.
 *
 * CAMBIOS (2026-12-17): la espera de 24 horas ahora también queda en el
 * historial (core_accesos_bloqueos, tipo "espera"). Se abre al entrar en
 * espera; la cierra un encargado al desbloquear (con su nombre y sus detalles)
 * o se cierra sola a las 24 horas (ver repository/activation.go). La espera
 * sigue controlándose con Redis; la fila es el registro.
 */

package service

import (
	"context"
	"errors"
	"log"
	"strconv"
	"strings"
	"time"

	"gestion-congregacion/backend/internal/models"
)

const (
	bloqueoFallos  = 10
	bloqueoGracia  = 3
	bloqueoVentana = 24 * time.Hour // si cambia, cambiarlo también en cerrarEsperasVencidas (repository/activation.go)
)

func claveEspera(id int) string { return "lg:24h:" + strconv.Itoa(id) }
func claveGracia(id int) string { return "lg:gracia:" + strconv.Itoa(id) }
func claveDia(id int) string    { return "lg:d:" + strconv.Itoa(id) }

func (s *Service) ctxRedis() (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.Background(), time.Second)
}

func (s *Service) existeClave(clave string) bool {
	ctx, cancel := s.ctxRedis()
	defer cancel()
	n, err := s.rdb.Exists(ctx, clave).Result()
	return err == nil && n > 0
}

func (s *Service) enEspera24h(personaID int) bool { return s.existeClave(claveEspera(personaID)) }

// registrarFalloDeCuenta: contraseña equivocada de una persona que existe.
func (s *Service) registrarFalloDeCuenta(personaID int) {
	if s.enEspera24h(personaID) {
		return
	}
	if s.existeClave(claveGracia(personaID)) {
		ctx, cancel := s.ctxRedis()
		defer cancel()
		n, err := s.rdb.Incr(ctx, claveGracia(personaID)).Result()
		if err == nil && n >= bloqueoGracia {
			s.rdb.Set(ctx, claveEspera(personaID), 1, bloqueoVentana)
			s.rdb.Del(ctx, claveGracia(personaID))
			// Registro en el historial. Si falla, la espera igual rige (Redis).
			if _, errBloqueo := s.repo.CrearBloqueo(personaID, "espera", nil, "", ""); errBloqueo != nil {
				log.Printf("❌ no se pudo registrar la espera de la cuenta %d: %v", personaID, errBloqueo)
			}
			log.Printf("🚫 ACCESO: persona %d en espera de 24 horas", personaID)
		}
		return
	}
	n, err := s.loginIncr(claveDia(personaID), bloqueoVentana)
	if err != nil {
		log.Printf("⚠️ login: no se pudo contar el fallo de la cuenta: %v", err)
		return
	}
	if n >= bloqueoFallos {
		creado, err := s.repo.CrearBloqueo(personaID, "intentos", nil, "", "")
		if err != nil {
			log.Printf("❌ no se pudo bloquear la cuenta %d: %v", personaID, err)
		} else if creado {
			log.Printf("🚫 ACCESO: persona %d bloqueada por %d fallos", personaID, n)
		}
	}
}

// accesoRestringido: bloqueo manual, o automático (bloqueo o espera de 24 h).
func (s *Service) accesoRestringido(personaID int) (manual, automatico bool, err error) {
	manual, intentos, err := s.repo.BloqueosAbiertos(personaID)
	if err != nil {
		return false, false, err
	}
	return manual, intentos || s.enEspera24h(personaID), nil
}

// limpiarFallos borra los contadores de una cuenta restablecida.
func (s *Service) limpiarFallos(personaID int, usuario string) {
	ctx, cancel := s.ctxRedis()
	defer cancel()
	claves := []string{claveEspera(personaID), claveGracia(personaID), claveDia(personaID)}
	if usuario != "" {
		claves = append(claves, "lg:u:"+strings.ToLower(usuario))
	}
	if err := s.rdb.Del(ctx, claves...).Err(); err != nil {
		log.Printf("⚠️ acceso: no se pudieron limpiar los contadores: %v", err)
	}
}

// BloquearAcceso: bloqueo manual de un encargado.
func (s *Service) BloquearAcceso(a *models.Actor, esSuper bool, personaID int, motivoID int64, detalles string) error {
	if motivoID <= 0 {
		return errDatosPersona("el motivo del bloqueo es obligatorio")
	}
	_, sinPermiso, err := s.accesoObjetivo(a, esSuper, personaID, false)
	if err != nil {
		return err
	}
	if sinPermiso != nil {
		return sinPermiso
	}
	detalles, err = normalizarDetalles(detalles)
	if err != nil {
		return err
	}
	motivo, err := s.validarMotivoDeUso(motivoID, "personas.bloqueo")
	if err != nil {
		return err
	}
	creado, err := s.repo.CrearBloqueo(personaID, "manual", motivo, detalles, a.PersonaID)
	if err != nil {
		return err
	}
	if !creado {
		return ErrPersonaSinCambio
	}
	return nil
}

// DesbloquearAcceso levanta todos los bloqueos de la persona (también la
// espera de 24 horas: CerrarBloqueos cierra la fila abierta de cada tipo).
func (s *Service) DesbloquearAcceso(a *models.Actor, esSuper bool, personaID int, detalles string) error {
	_, sinPermiso, err := s.accesoObjetivo(a, esSuper, personaID, false)
	if err != nil {
		return err
	}
	if sinPermiso != nil {
		return sinPermiso
	}
	detalles, err = normalizarDetalles(detalles)
	if err != nil {
		return err
	}
	manual, automatico, err := s.accesoRestringido(personaID)
	if err != nil {
		return err
	}
	if !manual && !automatico {
		return ErrPersonaSinCambio
	}
	usuario, _, err := s.repo.CuentaDePersona(personaID)
	if err != nil {
		return err
	}
	if _, err := s.repo.CerrarBloqueos(personaID, detalles, a.PersonaID); err != nil {
		return err
	}
	if automatico {
		s.limpiarFallos(personaID, usuario)
		ctx, cancel := s.ctxRedis()
		defer cancel()
		if err := s.rdb.Set(ctx, claveGracia(personaID), 0, bloqueoVentana).Err(); err != nil {
			return errors.New("desbloqueado, pero Redis no respondió")
		}
	}
	return nil
}
