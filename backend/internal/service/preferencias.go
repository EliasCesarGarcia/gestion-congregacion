/**
 * ARCHIVO: preferencias.go
 * UBICACIÓN: backend/internal/service/preferencias.go
 * DESCRIPCIÓN: Lógica de las preferencias por cuenta (T3). Valida lo que llega
 * del navegador y lo pasa al repositorio. La persona sale siempre del token.
 *
 * El tema NO se compara con una lista fija: los temas van a pasar a la base de
 * datos (T5) y el servidor no debe quedar desactualizado. Solo se exige un id
 * con forma válida; si el tema ya no existe, el navegador usa el de respaldo.
 */

package service

import (
	"encoding/json"
	"errors"
	"regexp"
	"strconv"
	"strings"

	"gestion-congregacion/backend/internal/models"
)

var (
	ErrPrefVacia        = errors.New("no se indicó ninguna preferencia")
	ErrPrefTema         = errors.New("tema no válido")
	ErrPrefTamano       = errors.New("tamaño de letra no válido")
	ErrPrefIdioma       = errors.New("idioma no válido")
	ErrPrefNotificacion = errors.New("canal de notificación no válido")
	ErrPrefExtra        = errors.New("datos extra no válidos")
)

var (
	prefTemaRe       = regexp.MustCompile(`^[a-z0-9_-]{1,40}$`)
	prefIdiomaRe     = regexp.MustCompile(`^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$`)
	prefClaveExtraRe = regexp.MustCompile(`^[a-z0-9_]{1,40}$`)
)

var prefTamanos = map[string]bool{"small": true, "normal": true, "large": true, "extra": true}

// Canales que la persona puede activar o desactivar (todos activados por defecto).
var prefCanales = map[string]bool{"correo": true, "red_social": true, "dispositivo": true}

const (
	prefMaxClavesExtra = 20
	prefMaxBytesExtra  = 2048
)

func prefPersonaID(personaID string) (int, error) {
	id, err := strconv.Atoi(personaID)
	if err != nil || id <= 0 {
		return 0, ErrPersonaIDInvalid
	}
	return id, nil
}

// GetPreferencias devuelve las preferencias de la persona. Si nunca guardó
// ninguna, tema, tamaño e idioma van null y las notificaciones, todas activadas.
func (s *Service) GetPreferencias(personaID string) (*models.PreferenciasUsuario, error) {
	id, err := prefPersonaID(personaID)
	if err != nil {
		return nil, err
	}

	fila, err := s.repo.GetPreferencias(id)
	if err != nil {
		return nil, err
	}

	out := &models.PreferenciasUsuario{
		Notificaciones: map[string]bool{"correo": true, "red_social": true, "dispositivo": true},
		Extra:          map[string]any{},
	}
	if fila == nil {
		return out, nil
	}

	out.Tema = fila.Tema
	out.TamanoFuente = fila.TamanoFuente
	out.Idioma = fila.Idioma
	out.ActualizadoAt = fila.ActualizadoAt

	var notif map[string]bool
	if json.Unmarshal([]byte(fila.Notificaciones), &notif) == nil {
		for canal, activo := range notif {
			out.Notificaciones[canal] = activo
		}
	}
	var extra map[string]any
	if json.Unmarshal([]byte(fila.Extra), &extra) == nil && extra != nil {
		out.Extra = extra
	}
	return out, nil
}

// GuardarPreferencias valida y guarda lo que vino; lo demás no se toca.
func (s *Service) GuardarPreferencias(personaID string, in models.PreferenciasEntrada) error {
	id, err := prefPersonaID(personaID)
	if err != nil {
		return err
	}

	if in.Tema == nil && in.TamanoFuente == nil && in.Idioma == nil &&
		len(in.Notificaciones) == 0 && len(in.Extra) == 0 {
		return ErrPrefVacia
	}

	if in.Tema != nil {
		v := strings.TrimSpace(*in.Tema)
		if !prefTemaRe.MatchString(v) {
			return ErrPrefTema
		}
		in.Tema = &v
	}
	if in.TamanoFuente != nil {
		v := strings.TrimSpace(*in.TamanoFuente)
		if !prefTamanos[v] {
			return ErrPrefTamano
		}
		in.TamanoFuente = &v
	}
	if in.Idioma != nil {
		v := strings.TrimSpace(*in.Idioma)
		if !prefIdiomaRe.MatchString(v) {
			return ErrPrefIdioma
		}
		in.Idioma = &v
	}

	for canal := range in.Notificaciones {
		if !prefCanales[canal] {
			return ErrPrefNotificacion
		}
	}
	notifJSON := "{}"
	if len(in.Notificaciones) > 0 {
		b, err := json.Marshal(in.Notificaciones)
		if err != nil {
			return ErrPrefNotificacion
		}
		notifJSON = string(b)
	}

	if len(in.Extra) > prefMaxClavesExtra {
		return ErrPrefExtra
	}
	for clave := range in.Extra {
		if !prefClaveExtraRe.MatchString(clave) {
			return ErrPrefExtra
		}
	}
	extraJSON := "{}"
	if len(in.Extra) > 0 {
		b, err := json.Marshal(in.Extra)
		if err != nil || len(b) > prefMaxBytesExtra {
			return ErrPrefExtra
		}
		extraJSON = string(b)
	}

	return s.repo.GuardarPreferencias(id, in.Tema, in.TamanoFuente, in.Idioma, notifJSON, extraJSON)
}
