/**
 * ARCHIVO: sessions.go
 * UBICACIÓN: backend/internal/service/sessions.go
 * DESCRIPCIÓN: Sesiones (S5). Cada sesión vive en Redis (ses:<sid>) con la
 * llave larga vigente (jti). Al renovar, la llave cambia. La anterior se tolera
 * 30 segundos (dos pestañas a la vez); después, usarla cierra la sesión.
 */

package service

import (
	"context"
	"errors"
	"strconv"
	"time"

	"gestion-congregacion/backend/internal/auth"

	"github.com/golang-jwt/jwt/v5"
	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"
)

const (
	DuracionAcceso = 15 * time.Minute
	sesionSinUso   = 7 * 24 * time.Hour
	sesionMaxima   = 30 * 24 * time.Hour
	graciaSegundos = 30
)

// ErrSesionInvalida: la sesión no existe, venció o se cerró.
var ErrSesionInvalida = errors.New("sesión no válida")

// Sesion: llaves que se entregan. Larga vacía = no cambia la cookie larga.
type Sesion struct {
	Acceso, Larga string
	VenceLarga    time.Time
}

// rotar: 1 = rotó; 2 = llave anterior dentro de la gracia; 0 = no hay sesión;
// -1 = llave reutilizada (la sesión se borra).
var rotar = redis.NewScript(`
local v = redis.call('HMGET', KEYS[1], 'jti', 'prev', 'until')
if not v[1] then return 0 end
if v[1] == ARGV[1] then
  redis.call('HSET', KEYS[1], 'jti', ARGV[2], 'prev', ARGV[1], 'until', ARGV[4] + ARGV[5])
  redis.call('EXPIRE', KEYS[1], ARGV[3])
  return 1
end
if v[2] == ARGV[1] and tonumber(v[3]) >= tonumber(ARGV[4]) then return 2 end
redis.call('DEL', KEYS[1])
return -1
`)

func firmar(sub, pid, sid, jti string, ver int, abs time.Time) (Sesion, error) {
	var out Sesion
	ahora := time.Now()
	var err error
	out.Acceso, err = auth.FirmarSesion(jwt.MapClaims{"sub": sub, "pid": pid, "typ": "access",
		"sid": sid, "ver": ver, "exp": ahora.Add(DuracionAcceso).Unix()})
	if err != nil || jti == "" {
		return out, err
	}
	out.VenceLarga = ahora.Add(sesionSinUso)
	if abs.Before(out.VenceLarga) {
		out.VenceLarga = abs
	}
	out.Larga, err = auth.FirmarSesion(jwt.MapClaims{"sub": sub, "pid": pid, "typ": "refresh",
		"sid": sid, "ver": ver, "jti": jti, "abs": abs.Unix(), "exp": out.VenceLarga.Unix()})
	return out, err
}

// AbrirSesion crea una sesión nueva. Necesita Redis: sin él no se ingresa.
func (s *Service) AbrirSesion(sub, pid string) (Sesion, error) {
	a, err := s.repo.GetActor(pid)
	if err != nil {
		return Sesion{}, err
	}
	sid, err := auth.NuevoID()
	if err != nil {
		return Sesion{}, err
	}
	jti, err := auth.NuevoID()
	if err != nil {
		return Sesion{}, err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	pipe := s.rdb.TxPipeline()
	pipe.HSet(ctx, "ses:"+sid, "jti", jti)
	pipe.Expire(ctx, "ses:"+sid, sesionSinUso)
	if _, err := pipe.Exec(ctx); err != nil {
		return Sesion{}, err
	}
	return firmar(sub, pid, sid, jti, a.SesionVersion, time.Now().Add(sesionMaxima))
}

// leerLarga valida la firma, el tipo y los datos de la llave larga.
func leerLarga(llave string) (jwt.MapClaims, error) {
	token, err := auth.ValidarJWT(llave)
	if err != nil || !token.Valid {
		return nil, ErrSesionInvalida
	}
	c, ok := token.Claims.(jwt.MapClaims)
	if !ok || c["typ"] != "refresh" {
		return nil, ErrSesionInvalida
	}
	for _, k := range []string{"pid", "sid", "jti"} {
		if v, _ := c[k].(string); v == "" {
			return nil, ErrSesionInvalida
		}
	}
	return c, nil
}

// RenovarSesion rota la llave larga y entrega una llave corta nueva.
func (s *Service) RenovarSesion(llave string) (Sesion, error) {
	c, err := leerLarga(llave)
	if err != nil {
		return Sesion{}, err
	}
	sub, _ := c["sub"].(string)
	pid, _ := c["pid"].(string)
	sid, _ := c["sid"].(string)
	jti, _ := c["jti"].(string)
	ver, _ := c["ver"].(float64)
	abs, _ := c["abs"].(float64)

	a, err := s.repo.GetActor(pid)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return Sesion{}, ErrSesionInvalida
	}
	if err != nil {
		return Sesion{}, err
	}
	fin := time.Unix(int64(abs), 0)
	if a.Estado != "ALTA" || a.SesionVersion != int(ver) || !fin.After(time.Now()) {
		return Sesion{}, ErrSesionInvalida
	}
	nuevo, err := auth.NuevoID()
	if err != nil {
		return Sesion{}, err
	}
	ttl := sesionSinUso
	if resto := time.Until(fin); resto < ttl {
		ttl = resto
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	r, err := rotar.Run(ctx, s.rdb, []string{"ses:" + sid}, jti, nuevo,
		strconv.Itoa(int(ttl.Seconds())+1), time.Now().Unix(), graciaSegundos).Int()
	switch {
	case err != nil:
		return Sesion{}, err
	case r == 1:
		return firmar(sub, pid, sid, nuevo, int(ver), fin)
	case r == 2:
		return firmar(sub, pid, sid, "", int(ver), fin)
	}
	return Sesion{}, ErrSesionInvalida
}

// BorrarSesion cierra una sesión por su id.
func (s *Service) BorrarSesion(sid string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	return s.rdb.Del(ctx, "ses:"+sid).Err()
}

// CerrarSesionPorLlave: logout de este dispositivo.
func (s *Service) CerrarSesionPorLlave(llave string) error {
	c, err := leerLarga(llave)
	if err != nil {
		return nil // ya no sirve: no hay nada que cerrar
	}
	sid, _ := c["sid"].(string)
	return s.BorrarSesion(sid)
}

// SesionActiva dice si la sesión sigue abierta.
func (s *Service) SesionActiva(sid string) (bool, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 300*time.Millisecond)
	defer cancel()
	n, err := s.rdb.Exists(ctx, "ses:"+sid).Result()
	return n > 0, err
}

// CerrarTodasLasSesiones sube la versión de sesión de la persona.
func (s *Service) CerrarTodasLasSesiones(pid string) error {
	id, err := strconv.Atoi(pid)
	if err != nil || id <= 0 {
		return ErrSesionInvalida
	}
	return s.repo.SubirVersionSesion(id)
}
