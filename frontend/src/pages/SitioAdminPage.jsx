/**
 * ARCHIVO: SitioAdminPage.jsx
 * UBICACIÓN: frontend/src/pages/SitioAdminPage.jsx
 * DESCRIPCIÓN: "Administración del sitio" (ruta /admin/sitio, solo superadmin):
 * pantalla de entrada con una tarjeta grande por cada panel de administración
 * (ícono, nombre, una línea de ayuda y flecha). En celular las tarjetas se
 * apilan. Si la persona no es superadmin, vuelve al inicio (la seguridad real
 * la decide el backend en cada ruta).
 *
 * "Cargos de la congregación" ya no está acá: está en el menú "Gestión de
 * personas" porque también lo usan los ancianos de cada congregación.
 *
 * Para sumar un panel nuevo: agregar un objeto a la lista `paneles`.
 *
 * Reglas del proyecto: texto al inicio (solo el encabezado va centrado), textos
 * con t("clave", "Español"), colores jw-*, tamaños en rem, propiedades lógicas.
 */

import { useContext } from "react";
import { Link, Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Building2,
  ChevronRight,
  LayoutDashboard,
  ListChecks,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
} from "lucide-react";
import { AppContext } from "../context/AppContext";
import EncabezadoPagina from "../components/ui/EncabezadoPagina";
import Migas from "../components/ui/Migas";

function SitioAdminPage() {
  const { t } = useTranslation();
  const { permisos } = useContext(AppContext);

  // Mientras el servidor no dijo qué permisos tiene la persona, no se decide nada.
  if (!permisos.cargado) return null;
  if (!permisos.es_superadmin) return <Navigate to="/" replace />;

  const paneles = [
    {
      to: "/admin/congregaciones",
      icono: Building2,
      titulo: t("nav_admin_congregaciones", "Congregaciones"),
      ayuda: t(
        "sitio_ayuda_congregaciones",
        "Alta, edición y estado de cada congregación.",
      ),
    },
    {
      to: "/admin/catalogo-motivos",
      icono: ListChecks,
      titulo: t("nav_admin_catalogo_motivos", "Motivos de personas y cargos"),
      ayuda: t(
        "sitio_ayuda_catalogo_motivos",
        "Motivos de alta, baja, cambio de grupo y cargos.",
      ),
    },
    {
      to: "/admin/motivos",
      icono: Tag,
      titulo: t("nav_admin_motivos", "Motivos de puestos"),
      ayuda: t(
        "sitio_ayuda_motivos",
        "Motivos para asignar y quitar puestos de departamentos.",
      ),
    },
    {
      to: "/admin/modulos",
      icono: SlidersHorizontal,
      titulo: t("nav_admin_modules", "Módulos del sistema"),
      ayuda: t(
        "sitio_ayuda_modulos",
        "Los departamentos y módulos que se ofrecen en el sistema.",
      ),
    },
    {
      to: "/admin/superadmins",
      icono: ShieldCheck,
      titulo: t("nav_admin_superadmins", "Superadministradores"),
      ayuda: t(
        "sitio_ayuda_superadmins",
        "Quiénes tienen acceso total al sitio, con su historial.",
      ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-6 sm:px-6">
      <Migas
        items={[
          { label: t("nav_config", "Configuración") },
          { label: t("nav_config_sitio", "Administración del sitio") },
        ]}
      />

      <EncabezadoPagina
        icono={LayoutDashboard}
        titulo={t("sitio_titulo", "Administración del sitio")}
        descripcion={t(
          "sitio_desc",
          "Elegí un panel para administrar. Solo lo ven los superadministradores.",
        )}
      />

      <ul className="grid gap-3 sm:grid-cols-2">
        {paneles.map(({ to, icono: Icono, titulo, ayuda }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex h-full items-center gap-4 rounded-tarjeta border border-jw-borde-suave bg-jw-card p-4 text-start text-jw-text-main shadow-tarjeta transition duration-200 ease-apple hover:border-jw-foco/70 hover:bg-jw-hover hover:shadow-flotante active:scale-[0.99] active:bg-jw-presionado focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jw-foco"
            >
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-control bg-jw-navy text-jw-text-light">
                {Icono && <Icono className="w-6 h-6" aria-hidden="true" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold leading-tight">
                  {titulo}
                </span>
                <span className="mt-1 block text-sm text-jw-texto-suave">
                  {ayuda}
                </span>
              </span>
              <ChevronRight
                className="w-5 h-5 shrink-0 text-jw-texto-suave rtl:rotate-180"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default SitioAdminPage;
