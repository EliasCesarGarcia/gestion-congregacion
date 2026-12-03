/**
 * ARCHIVO: MigasAdmin.jsx
 * UBICACIÓN: frontend/src/components/MigasAdmin.jsx
 * DESCRIPCIÓN: Dibuja la ruta de migas arriba de cada panel de administración
 * del superadmin ("Configuración › Administración del sitio › <panel>"), para
 * volver a la pantalla de entrada sin usar el menú. App.jsx lo coloca una sola
 * vez encima de las rutas: las páginas no necesitan cambiar.
 *
 * Solo aparece para el superadmin y solo en los paneles de la lista RUTAS.
 * (/admin/encargados y /admin/cargos no están: son de "Gestión de personas" y
 * los usan también los encargados generales; /admin/cargos dibuja sus propias
 * migas dentro de la página.) Para sumar un panel nuevo: agregar una línea.
 *
 * La pantalla de entrada (/admin/sitio) dibuja sus propias migas.
 */

import { useContext } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AppContext } from "../context/AppContext";
import Migas from "./ui/Migas";

// ruta -> [clave de traducción, texto en español]
const RUTAS = {
  "/admin/congregaciones": ["nav_admin_congregaciones", "Congregaciones"],
  "/admin/catalogo-motivos": [
    "nav_admin_catalogo_motivos",
    "Motivos de personas y cargos",
  ],
  "/admin/motivos": ["nav_admin_motivos", "Motivos de puestos"],
  "/admin/modulos": ["nav_admin_modules", "Módulos del sistema"],
};

function MigasAdmin() {
  const { t } = useTranslation();
  const { permisos } = useContext(AppContext);
  const { pathname } = useLocation();

  if (!permisos.es_superadmin) return null;

  const ruta = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const panel = Object.hasOwn(RUTAS, ruta) ? RUTAS[ruta] : null;
  if (!panel) return null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 pt-4">
      <Migas
        items={[
          { label: t("nav_config", "Configuración") },
          {
            label: t("nav_config_sitio", "Administración del sitio"),
            to: "/admin/sitio",
          },
          { label: t(panel[0], panel[1]) },
        ]}
      />
    </div>
  );
}

export default MigasAdmin;
