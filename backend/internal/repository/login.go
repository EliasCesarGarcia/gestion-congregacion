/**
 * ARCHIVO: login.go
 * UBICACIÓN: backend/internal/repository/login.go
 * DESCRIPCIÓN: Búsqueda del usuario para el login (versión endurecida).
 *
 * DIFERENCIAS con GetUserForLogin (repository.go, que queda sin uso):
 *  - "No encontrado" se devuelve como (nil, nil): no es un error.
 *  - El circuit breaker solo se activa por fallas de infraestructura
 *    (conexión, tiempo de espera). Un error de la consulta causado por lo que
 *    escribió quien llama (por ejemplo, un carácter nulo) NO lo activa: antes,
 *    cinco pedidos así apagaban el sitio 30 segundos.
 *  - El usuario ya llega validado desde el servicio (3 a 40 caracteres, sin
 *    espacios ni caracteres de control).
 */

package repository

import (
	"context"
	"errors"
	"io"
	"log"
	"net"
	"strings"
	"time"

	"gestion-congregacion/backend/internal/models"
	"gestion-congregacion/backend/internal/monitor"
)

const sqlLoginSelectUsuarios = `
	core_usuarios.id,
	core_usuarios.persona_id,
	core_usuarios.username_temp as username_temp,
	core_usuarios.password_hash,
	core_personas.apellido_nombre as nombre_completo,
	core_personas.url_imagen as foto_url,
	core_personas.email,
	core_personas.contacto,
	core_personas.estado,
	COALESCE(core_personas.rol_app, 'publicador') as rol_app,
	COALESCE(core_congregaciones.id::text, '') as congregacion_id,
	COALESCE(core_congregaciones.activa, false) as cong_activa,
	core_congregaciones.nombre as congregacion_nombre,
	core_congregaciones.numero_congregacion,
	core_congregaciones.zona_horaria,
	core_congregaciones.direccion,
	core_congregaciones.codigo_postal,
	core_congregaciones.ciudad,
	core_congregaciones.partido,
	core_congregaciones.provincia_estado as provincia,
	core_congregaciones.pais,
	core_congregaciones.region
`

const sqlLoginSelectPersonas = `
	core_personas.id as persona_id,
	core_personas.apellido_nombre as nombre_completo,
	core_personas.email,
	core_personas.contacto,
	core_personas.url_imagen as foto_url,
	core_personas.username_temp as username_temp,
	core_personas.password_hash,
	core_personas.estado,
	COALESCE(core_personas.rol_app, 'publicador') as rol_app,
	COALESCE(core_congregaciones.id::text, '') as congregacion_id,
	COALESCE(core_congregaciones.activa, false) as cong_activa,
	core_congregaciones.nombre as congregacion_nombre,
	core_congregaciones.numero_congregacion,
	core_congregaciones.zona_horaria,
	core_congregaciones.direccion,
	core_congregaciones.codigo_postal,
	core_congregaciones.ciudad,
	core_congregaciones.partido,
	core_congregaciones.provincia_estado as provincia,
	core_congregaciones.pais,
	core_congregaciones.region
`

// loginEsFallaInfra dice si el error es de conexión o de tiempo de espera
// (la base no responde), y no un problema de la consulta en sí.
func loginEsFallaInfra(err error) bool {
	if err == nil {
		return false
	}
	if errors.Is(err, context.DeadlineExceeded) ||
		errors.Is(err, io.EOF) ||
		errors.Is(err, io.ErrUnexpectedEOF) {
		return true
	}
	var ne net.Error
	if errors.As(err, &ne) {
		return true
	}
	mensaje := strings.ToLower(err.Error())
	for _, pista := range []string{
		"connection refused",
		"connection reset",
		"broken pipe",
		"too many connections",
		"no such host",
		"i/o timeout",
		"failed to connect",
		"server closed the connection",
	} {
		if strings.Contains(mensaje, pista) {
			return true
		}
	}
	return false
}

// loginFalla anota el error y, solo si es de infraestructura, suma al breaker.
func loginFalla(err error, consulta int) error {
	log.Printf("❌ DB error en login (consulta %d): %v", consulta, err)
	if loginEsFallaInfra(err) {
		monitor.TripCircuit()
	}
	return err
}

// GetUserForLoginSeguro busca a la persona por su usuario (sin distinguir
// mayúsculas). Devuelve (nil, nil) si no existe o no está en ALTA.
func (r *Repository) GetUserForLoginSeguro(username string) (*models.Usuario, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	// Intento 1: usuarios con acceso en core_usuarios
	var u models.Usuario
	res := r.db.WithContext(ctx).Table("core_usuarios").
		Select(sqlLoginSelectUsuarios).
		Joins("LEFT JOIN core_personas ON core_personas.id = core_usuarios.persona_id").
		Joins("LEFT JOIN core_congregaciones ON core_congregaciones.id = core_usuarios.congregacion_id").
		Where("LOWER(core_usuarios.username_temp) = LOWER(?) AND core_personas.estado = 'ALTA'", username).
		Limit(1).Scan(&u)
	if res.Error != nil {
		return nil, loginFalla(res.Error, 1)
	}
	if res.RowsAffected > 0 {
		monitor.ResetFailures()
		return &u, nil
	}

	// Intento 2: persona normal en core_personas
	var p models.Usuario
	res = r.db.WithContext(ctx).Table("core_personas").
		Select(sqlLoginSelectPersonas).
		Joins("LEFT JOIN core_congregaciones ON core_congregaciones.id = core_personas.congregacion_id").
		Where("LOWER(core_personas.username_temp) = LOWER(?) AND core_personas.estado = 'ALTA'", username).
		Limit(1).Scan(&p)
	if res.Error != nil {
		return nil, loginFalla(res.Error, 2)
	}
	monitor.ResetFailures()
	if res.RowsAffected == 0 {
		return nil, nil
	}
	return &p, nil
}