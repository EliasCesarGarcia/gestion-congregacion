/**
 * ARCHIVO: superadmins.go
 * UBICACIÓN: backend/internal/service/superadmins.go
 * DESCRIPCIÓN: Reglas de los superadministradores (T4, parte 2).
 *
 *  - Titulares: los ids de SUPERADMIN_PERSONA_IDS (Render). Siempre son
 *    superadmin, no se pueden quitar desde el sitio y son los únicos que
 *    otorgan o quitan el permiso a otras personas.
 *  - El permiso otorgado desde el sitio vive en core_superadmins, con su
 *    historial (quién lo dio, cuándo y por qué; quién lo quitó).
 *  - Solo se otorga a personas que existen, están en ALTA y pertenecen a una
 *    congregación cargada en el sitio.
 *
 * Los titulares los recibe cada función como parámetro (los lee el handler de
 * la variable de entorno), así el service no depende del entorno.
 */

package service

import (
	"errors"
	"sort"
	"strconv"
	"strings"
	"unicode/utf8"

	"gestion-congregacion/backend/internal/models"
)

var (
	ErrSuperPersonaInvalida = errors.New("persona_id no válido")
	ErrSuperPersonaNoExiste = errors.New("la persona no existe")
	ErrSuperPersonaBaja     = errors.New("la persona está de baja: el permiso solo se otorga a una persona en alta")
	ErrSuperSinCongregacion = errors.New("la persona no pertenece a ninguna congregación cargada en el sitio")
	ErrSuperSinRegistro     = errors.New("esa persona no figura entre los superadministradores")
	ErrSuperYaEs            = errors.New("esa persona ya es superadministradora")
	ErrSuperTitular         = errors.New("esa persona es titular (se define en el servidor): no se puede quitar desde el sitio")
	ErrSuperNoVigente       = errors.New("esa persona no es superadministradora")
	ErrSuperDetalles        = errors.New("los detalles admiten hasta 600 caracteres")
)

const maxDetallesSuper = 600

// SuperAdminsVigentes devuelve los ids (texto) con un período abierto en la
// tabla. Lo usa el caché de EsSuperAdmin.
func (s *Service) SuperAdminsVigentes() ([]string, error) {
	ids, err := s.repo.SuperAdminsVigentesIDs()
	if err != nil {
		return nil, err
	}
	salida := make([]string, 0, len(ids))
	for _, id := range ids {
		salida = append(salida, strconv.Itoa(id))
	}
	return salida, nil
}

func esTitular(titulares []string, personaID int) bool {
	texto := strconv.Itoa(personaID)
	for _, t := range titulares {
		if strings.TrimSpace(t) == texto {
			return true
		}
	}
	return false
}

// ListSuperAdmins arma la lista de la pantalla: titulares, vigentes e historial.
func (s *Service) ListSuperAdmins(titulares []string) (*models.SuperAdminsLista, error) {
	idsTitulares := make([]int, 0, len(titulares))
	for _, t := range titulares {
		if id, err := strconv.Atoi(strings.TrimSpace(t)); err == nil && id > 0 {
			idsTitulares = append(idsTitulares, id)
		}
	}
	sort.Ints(idsTitulares)

	titularesFilas, err := s.repo.PersonasParaTitulares(idsTitulares)
	if err != nil {
		return nil, err
	}
	todas, err := s.repo.ListSuperAdmins()
	if err != nil {
		return nil, err
	}

	lista := &models.SuperAdminsLista{
		Titulares: titularesFilas,
		Vigentes:  []models.SuperAdminFila{},
		Historial: []models.SuperAdminFila{},
	}
	for _, f := range todas {
		switch {
		case !f.Vigente:
			lista.Historial = append(lista.Historial, f)
		case esTitular(titulares, f.PersonaID):
			// Ya figura como titular: no se repite entre los vigentes.
		default:
			lista.Vigentes = append(lista.Vigentes, f)
		}
	}
	return lista, nil
}

func validarDetallesSuper(detalles string) (string, error) {
	d := strings.TrimSpace(detalles)
	if utf8.RuneCountInString(d) > maxDetallesSuper {
		return "", ErrSuperDetalles
	}
	return d, nil
}

// AgregarSuperAdmin otorga el permiso. `actorID` es la persona del token; el
// handler ya comprobó que es titular.
func (s *Service) AgregarSuperAdmin(actorID string, titulares []string, personaID int, detalles string) error {
	actor, err := strconv.Atoi(actorID)
	if err != nil || actor <= 0 || personaID <= 0 {
		return ErrSuperPersonaInvalida
	}
	d, err := validarDetallesSuper(detalles)
	if err != nil {
		return err
	}
	if esTitular(titulares, personaID) {
		return ErrSuperYaEs
	}

	estado, conCongregacion, existe, err := s.repo.DatosParaSuperAdmin(personaID)
	if err != nil {
		return err
	}
	if !existe {
		return ErrSuperPersonaNoExiste
	}
	if estado != "ALTA" {
		return ErrSuperPersonaBaja
	}
	if !conCongregacion {
		return ErrSuperSinCongregacion
	}

	if err := s.repo.InsertarSuperAdmin(personaID, actor, d); err != nil {
		// 23505 = índice único: ya tiene un período abierto.
		if strings.Contains(err.Error(), "23505") {
			return ErrSuperYaEs
		}
		return err
	}
	return nil
}

// QuitarSuperAdmin cierra el período abierto. Un titular no se puede quitar.
func (s *Service) QuitarSuperAdmin(actorID string, titulares []string, personaID int, detalles string) error {
	actor, err := strconv.Atoi(actorID)
	if err != nil || actor <= 0 || personaID <= 0 {
		return ErrSuperPersonaInvalida
	}
	d, err := validarDetallesSuper(detalles)
	if err != nil {
		return err
	}
	if esTitular(titulares, personaID) {
		return ErrSuperTitular
	}

	cerradas, err := s.repo.CerrarSuperAdmin(personaID, actor, d)
	if err != nil {
		return err
	}
	if cerradas == 0 {
		return ErrSuperNoVigente
	}
	return nil
}

// DetalleSuperAdmin devuelve la ficha completa de una persona que es o fue
// superadmin (titular, con período abierto o con períodos cerrados): sus datos,
// su congregación y su historial de altas y bajas con motivos.
func (s *Service) DetalleSuperAdmin(titulares []string, personaID int) (*models.SuperAdminDetalle, error) {
	if personaID <= 0 {
		return nil, ErrSuperPersonaInvalida
	}
	if !esTitular(titulares, personaID) {
		tuvo, err := s.repo.TuvoSuperAdmin(personaID)
		if err != nil {
			return nil, err
		}
		if !tuvo {
			return nil, ErrSuperSinRegistro
		}
	}

	persona, err := s.repo.PersonaParaSuperAdmin(personaID)
	if err != nil {
		return nil, err
	}
	if persona == nil {
		return nil, ErrSuperPersonaNoExiste
	}
	congregacion, err := s.repo.CongregacionParaSuperAdmin(persona.CongregacionID)
	if err != nil {
		return nil, err
	}
	estados, err := s.repo.EstadosParaSuperAdmin(personaID)
	if err != nil {
		return nil, err
	}
	if estados == nil {
		estados = []models.SuperAdminEstado{}
	}
	return &models.SuperAdminDetalle{Persona: *persona, Congregacion: congregacion, Estados: estados}, nil
}
