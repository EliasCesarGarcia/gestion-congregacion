/**
 * ARCHIVO: routes.go
 * UBICACIÓN: backend/internal/routes/routes.go
 * DESCRIPCIÓN: Registro centralizado de endpoints.
 * Conecta las URLs con sus respectivos Handlers.
 *
 * CAMBIOS (2026-12-08): las rutas que escriben llevan su método (POST) y ya no
 * aceptan GET desde otro sitio; las protegidas exigen JSON cuando traen cuerpo
 * (SoloJSONConCuerpo); Swagger solo con ENABLE_SWAGGER=true.
 *
 * CAMBIOS (2026-12-11, S4b): /ws y GET /api/seguridad-info exigen sesión;
 * /api/publicaciones es solo GET; se sacó /api/upload-backend (era un esqueleto
 * que no guardaba nada).
 *
 * CAMBIOS (2026-12-09, S4a): el login es solo POST y usa LoginSeguroHandler
 * (handlers/login.go).
 *
 * CAMBIOS (2026-12-18): GET /health, pública, responde 200 sin tocar la base ni
 * Redis. Sirve para el ping externo que evita que Render (plan gratis) se duerma.
 */

package routes

import (
	"gestion-congregacion/backend/internal/handlers"
	"gestion-congregacion/backend/internal/service"
	"net/http"
	"os"

	_ "gestion-congregacion/backend/docs"

	httpSwagger "github.com/swaggo/http-swagger"
)

// RegisterRoutes organiza todos los puntos de entrada de la API
func RegisterRoutes(mux *http.ServeMux, svc *service.Service) {

	// protegida = sesión válida (AuthMiddleware) + actor leído de la base (ActorMiddleware)
	protegida := func(h http.Handler) http.Handler {
		return handlers.AuthMiddleware(handlers.SoloJSONConCuerpo(handlers.ActorMiddleware(svc)(h)))
	}

	// Superadmins (2026-12-05, T4 parte 2): EsSuperAdmin también lee core_superadmins.
	handlers.ConfigurarSuperAdmins(svc)

	// --- DOCUMENTACIÓN Y TIEMPO REAL ---
	// Swagger solo si se pide (ENABLE_SWAGGER=true en el .env local). En producción queda apagado:
	// mostrar todos los endpoints ayuda a quien ataca.
	if os.Getenv("ENABLE_SWAGGER") == "true" {
		mux.Handle("/swagger/", httpSwagger.WrapHandler)
	}
	// Canal de avisos en tiempo real (S4b): exige sesión y un Origin permitido (ver handlers.WebSocketHandler).
	mux.Handle("GET /ws", protegida(handlers.WebSocketHandler()))

	// --- RUTAS PÚBLICAS ---
	// Salud del servicio (2026-12-18): no usa sesión, base de datos ni Redis y no
	// devuelve datos. También responde a HEAD (Go lo permite en las rutas GET).
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	mux.HandleFunc("GET /api/publicaciones", handlers.GetPublicaciones(svc))
	mux.HandleFunc("POST /api/login-final", handlers.LoginSeguroHandler(svc))

	// Activación por código (2026-12-13): pública; el código es la credencial.
	mux.HandleFunc("POST /api/activar/verificar", handlers.VerificarActivacionHandler(svc))
	mux.HandleFunc("POST /api/activar/rechazar", handlers.RechazarActivacionHandler(svc))
	mux.HandleFunc("POST /api/activar/confirmar", handlers.ConfirmarActivacionHandler(svc))

	// Recuperación de cuenta CERRADA (2026-10-21) hasta rehacer el login:
	// estas rutas filtraban emails, mandaban correos sin límite y el PIN no
	// estaba atado a ninguna cuenta. Se reabren con el flujo nuevo.
	rutaCerrada := func(w http.ResponseWriter, r *http.Request) {
		http.Error(w, "Función temporalmente deshabilitada", http.StatusServiceUnavailable)
	}
	mux.HandleFunc("/api/request-pin", rutaCerrada)
	mux.HandleFunc("/api/verify-pin", rutaCerrada)
	mux.HandleFunc("/api/recover-user-id", rutaCerrada)
	mux.HandleFunc("/api/send-username-real", rutaCerrada)
	mux.HandleFunc("/api/identify-user", rutaCerrada)

	// Boletín de seguridad (S4b): ahora exige sesión (solo lo usa Mi Perfil).
	mux.Handle("GET /api/seguridad-info", protegida(http.HandlerFunc(handlers.GetSeguridadInfoHandler(svc))))

	// CAMBIO DE CONTRASEÑA (2026-10-20): exige sesión y la contraseña actual; la persona
	// sale del token. El nombre de la ruta se mantiene porque el frontend la usa.
	// "Olvidé mi contraseña" sigue SIN ruta hasta rehacer ese flujo.
	mux.Handle("POST /api/reset-password", protegida(http.HandlerFunc(handlers.ChangePasswordHandler(svc))))

	// --- RUTAS PROTEGIDAS (Middleware Aplicado) ---
	// Perfil
	mux.Handle("POST /api/update-profile", protegida(http.HandlerFunc(handlers.UpdateProfileDataHandler(svc))))
	mux.Handle("POST /api/upload-foto", protegida(http.HandlerFunc(handlers.UploadFotoHandler(svc))))

	// Personas de mi congregación (2026-10-24): coordinador, secretario, servicio o superadmin
	mux.Handle("GET /api/personas", protegida(http.HandlerFunc(handlers.ListPersonasHandler(svc))))

	// Módulo de personas (2026-11-01), lectura: encargados generales y superadmin.
	mux.Handle("GET /api/personas/buscar", protegida(http.HandlerFunc(handlers.BuscarPersonasHandler(svc))))
	mux.Handle("GET /api/personas/conteos", protegida(http.HandlerFunc(handlers.ConteosPersonasHandler(svc))))
	mux.Handle("GET /api/personas/ficha", protegida(http.HandlerFunc(handlers.FichaPersonaHandler(svc))))
	mux.Handle("GET /api/personas/historial", protegida(http.HandlerFunc(handlers.HistorialPersonaHandler(svc))))
	// Módulo de personas (2026-11-01), escritura: encargados generales y superadmin.
	mux.Handle("POST /api/personas/crear", protegida(http.HandlerFunc(handlers.CrearPersonaHandler(svc))))
	mux.Handle("POST /api/personas/editar", protegida(http.HandlerFunc(handlers.EditarPersonaHandler(svc))))
	mux.Handle("POST /api/personas/situacion", protegida(http.HandlerFunc(handlers.CambiarSituacionPersonaHandler(svc))))
	mux.Handle("POST /api/personas/situaciones/fechas", protegida(http.HandlerFunc(handlers.ModificarFechasSituacionHandler(svc))))
	mux.Handle("POST /api/personas/estado/fechas", protegida(http.HandlerFunc(handlers.ModificarFechasEstadoHandler(svc))))
	// Rol de la aplicación (2026-11-01): solo superadmin asigna coordinador, secretario y servicio.
	mux.Handle("POST /api/admin/personas/rol", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.CambiarRolPersonaHandler(svc)))))
	// Rotación de roles (2026-11-03): los tres encargados, solo en su congregación.
	mux.Handle("POST /api/personas/roles/rotar", protegida(http.HandlerFunc(handlers.RotarRolesPersonasHandler(svc))))
	mux.Handle("POST /api/personas/roles/fechas", protegida(http.HandlerFunc(handlers.ModificarFechasRolHandler(svc))))
	// Cargos de la congregación (2026-11-25; T4, 2026-12-02): superadmin y quien hoy es coordinador,
	// secretario o servicio, estos últimos solo en su congregación (lo exige cada handler).
	mux.Handle("GET /api/admin/cargos", protegida(handlers.CargosMiddleware(http.HandlerFunc(handlers.ListCargosHandler(svc)))))
	mux.Handle("POST /api/admin/cargos/cambiar", protegida(handlers.CargosMiddleware(http.HandlerFunc(handlers.CambiarCargosHandler(svc)))))
	mux.Handle("POST /api/admin/cargos/corregir", protegida(handlers.CargosMiddleware(http.HandlerFunc(handlers.CorregirCargoHandler(svc)))))
	// Período pasado y cerrado de un cargo, por ejemplo un coordinador interino (2026-11-27); mismo acceso que los cargos.
	mux.Handle("POST /api/admin/cargos/periodo-anterior", protegida(handlers.CargosMiddleware(http.HandlerFunc(handlers.PeriodoAnteriorCargoHandler(svc)))))
	// Bajas, reactivación y motivos de baja (2026-11-06).
	mux.Handle("POST /api/personas/baja", protegida(http.HandlerFunc(handlers.DarDeBajaPersonaHandler(svc))))
	mux.Handle("POST /api/personas/reactivar", protegida(http.HandlerFunc(handlers.ReactivarPersonaHandler(svc))))
	// Catálogo único de motivos (2026-11-14): los encargados leen los activos de un uso; solo el superadmin gestiona.
	mux.Handle("GET /api/personas/motivos", protegida(http.HandlerFunc(handlers.ListMotivosPersonasHandler(svc))))
	mux.Handle("GET /api/admin/catalogo-motivos", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.ListCatalogoMotivosAdminHandler(svc)))))
	mux.Handle("POST /api/admin/catalogo-motivos/crear", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.CrearCatalogoMotivoHandler(svc)))))
	mux.Handle("POST /api/admin/catalogo-motivos/editar", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.EditarCatalogoMotivoHandler(svc)))))
	mux.Handle("POST /api/admin/catalogo-motivos/uso", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.UsoCatalogoMotivoHandler(svc)))))
	// Grupos de servicio (2026-11-15): encargados generales y superadmin, solo en su congregación.
	mux.Handle("GET /api/personas/grupos", protegida(http.HandlerFunc(handlers.ListGruposHandler(svc))))
	mux.Handle("POST /api/personas/grupos/crear", protegida(http.HandlerFunc(handlers.CrearGrupoHandler(svc))))
	mux.Handle("POST /api/personas/grupos/editar", protegida(http.HandlerFunc(handlers.EditarGrupoHandler(svc))))
	mux.Handle("POST /api/personas/grupos/cerrar", protegida(http.HandlerFunc(handlers.CerrarGrupoHandler(svc))))
	mux.Handle("POST /api/personas/grupos/mover", protegida(http.HandlerFunc(handlers.MoverGrupoPersonaHandler(svc))))
	mux.Handle("POST /api/personas/grupos/mover-varios", protegida(http.HandlerFunc(handlers.MoverGrupoPersonasHandler(svc))))
	mux.Handle("POST /api/personas/grupos/encargados", protegida(http.HandlerFunc(handlers.CambiarEncargadoGrupoHandler(svc))))
	mux.Handle("POST /api/personas/grupos/movimientos/fechas", protegida(http.HandlerFunc(handlers.ModificarFechasMovimientoHandler(svc))))
	mux.Handle("POST /api/personas/grupos/encargados/fechas", protegida(http.HandlerFunc(handlers.ModificarFechasEncargadoHandler(svc))))
	mux.Handle("POST /api/personas/estado/corregir", protegida(http.HandlerFunc(handlers.CorregirEstadoPersonaHandler(svc))))
	mux.Handle("POST /api/personas/situaciones/corregir", protegida(http.HandlerFunc(handlers.CorregirSituacionPersonaHandler(svc))))
	mux.Handle("POST /api/personas/grupos/movimientos/corregir", protegida(http.HandlerFunc(handlers.CorregirMovimientoGrupoHandler(svc))))
	mux.Handle("POST /api/personas/grupos/encargados/corregir", protegida(http.HandlerFunc(handlers.CorregirEncargadoGrupoHandler(svc))))
	mux.Handle("GET /api/personas/grupos/historial", protegida(http.HandlerFunc(handlers.HistorialGrupoHandler(svc))))
	// Lo propio de cada persona: solo su ficha y sus historiales.
	mux.Handle("GET /api/me/ficha", protegida(http.HandlerFunc(handlers.MiFichaHandler(svc))))
	mux.Handle("GET /api/me/historial", protegida(http.HandlerFunc(handlers.MiHistorialHandler(svc))))
	// Preferencias por cuenta (2026-12-01, T3): tema, tamaño de letra, idioma y notificaciones.
	// Rigen en todos los dispositivos de la persona; si difieren con el navegador, manda la cuenta.
	mux.Handle("GET /api/me/preferencias", protegida(http.HandlerFunc(handlers.GetPreferenciasHandler(svc))))
	mux.Handle("PUT /api/me/preferencias", protegida(http.HandlerFunc(handlers.GuardarPreferenciasHandler(svc))))

	// Módulos y encargados (2026-10-24): ver los míos; asignar y quitar solo encargados generales o superadmin
	mux.Handle("GET /api/me", protegida(http.HandlerFunc(handlers.MeHandler())))
	mux.Handle("GET /api/mis-modulos", protegida(http.HandlerFunc(handlers.MisModulosHandler(svc))))
	mux.Handle("GET /api/modulos/asignaciones", protegida(http.HandlerFunc(handlers.ListAsignacionesHandler(svc))))
	mux.Handle("POST /api/modulos/asignar", protegida(http.HandlerFunc(handlers.AsignarPuestoHandler(svc))))
	mux.Handle("GET /api/modulos/historial", protegida(http.HandlerFunc(handlers.ListHistorialPuestosHandler(svc))))
	mux.Handle("POST /api/modulos/quitar", protegida(http.HandlerFunc(handlers.QuitarPuestoHandler(svc))))
	mux.Handle("POST /api/modulos/historial/fechas", protegida(http.HandlerFunc(handlers.ModificarFechasPuestoHandler(svc))))
	mux.Handle("GET /api/modulos/motivos", protegida(http.HandlerFunc(handlers.ListMotivosHandler(svc))))

	// Administración de módulos (2026-10-25): solo superadmins.
	mux.Handle("GET /api/admin/modulos", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.ListModulosAdminHandler(svc)))))
	mux.Handle("POST /api/admin/modulos/crear", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.CrearModuloHandler(svc)))))
	mux.Handle("POST /api/admin/modulos/editar", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.EditarModuloHandler(svc)))))
	mux.Handle("POST /api/admin/modulos/eliminar", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.EliminarModuloHandler(svc)))))
	// Motivos de puestos (2026-10-29): solo superadmins gestionan el catálogo.
	mux.Handle("GET /api/admin/motivos", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.ListMotivosAdminHandler(svc)))))
	mux.Handle("POST /api/admin/motivos/crear", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.CrearMotivoHandler(svc)))))
	mux.Handle("POST /api/admin/motivos/editar", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.EditarMotivoHandler(svc)))))

	// Congregaciones (2026-10-30): solo superadmins.
	mux.Handle("GET /api/admin/congregaciones", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.ListCongregacionesAdminHandler(svc)))))
	mux.Handle("POST /api/admin/congregaciones/crear", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.CrearCongregacionHandler(svc)))))
	mux.Handle("POST /api/admin/congregaciones/editar", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.EditarCongregacionHandler(svc)))))
	mux.Handle("POST /api/admin/congregaciones/estado", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.EstadoCongregacionHandler(svc)))))
	mux.Handle("POST /api/admin/congregaciones/eliminar", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.EliminarCongregacionHandler(svc)))))
	mux.Handle("GET /api/admin/congregaciones/historial", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.ListHistorialCongregacionesHandler(svc)))))

	// Superadministradores (2026-12-05, T4 parte 2): los ve cualquier superadmin;
	// agregar y quitar solo un titular (SUPERADMIN_PERSONA_IDS), lo exige cada handler.
	mux.Handle("GET /api/admin/superadmins", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.ListSuperAdminsHandler(svc)))))
	mux.Handle("GET /api/admin/superadmins/persona", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.DetalleSuperAdminHandler(svc)))))
	mux.Handle("POST /api/admin/superadmins/agregar", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.AgregarSuperAdminHandler(svc)))))
	mux.Handle("POST /api/admin/superadmins/quitar", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.QuitarSuperAdminHandler(svc)))))

	// Acceso de una persona (2026-12-13): encargados generales y superadmin.
	mux.Handle("GET /api/personas/acceso", protegida(handlers.EstadoAccesoHandler(svc)))
	mux.Handle("POST /api/personas/acceso/codigo", protegida(handlers.GenerarCodigoHandler(svc)))
	mux.Handle("POST /api/personas/acceso/bloquear", protegida(handlers.BloquearAccesoHandler(svc)))
	mux.Handle("POST /api/personas/acceso/desbloquear", protegida(handlers.DesbloquearAccesoHandler(svc)))

	// Sesiones (S5)
	mux.HandleFunc("POST /api/refresh", handlers.RefreshSesionHandler(svc))
	mux.HandleFunc("POST /api/refresh/logout", handlers.LogoutSesionHandler(svc))
	mux.Handle("POST /api/logout-all", protegida(handlers.LogoutTodasHandler(svc)))

	// Administración de Seguridad (2026-10-21): solo superadmins.
	// Orden: primero AuthMiddleware (valida sesión), después SuperAdminMiddleware.
	mux.Handle("POST /api/broadcast-seguridad", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.BroadcastSeguridadUpdateHandler(svc)))))
	mux.Handle("POST /api/save-seguridad-info", protegida(handlers.SuperAdminMiddleware(http.HandlerFunc(handlers.SaveSeguridadInfoHandler(svc)))))

	// Utilitarios
	// /api/upload-backend se sacó (S4b): era un esqueleto sin lógica. Las fotos de perfil irán por S6.
}
