/**
 * ARCHIVO: sessions.go
 * UBICACIÓN: backend/internal/repository/sessions.go
 * DESCRIPCIÓN: Versión de sesión de cada persona (S5).
 */

package repository

import (
	"context"
	"time"

	"gorm.io/gorm"
)

// SubirVersionSesion cierra todas las sesiones de la persona.
func (r *Repository) SubirVersionSesion(personaID int) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return r.db.WithContext(ctx).Table("core_personas").Where("id = ?", personaID).
		Update("sesion_version", gorm.Expr("sesion_version + 1")).Error
}
