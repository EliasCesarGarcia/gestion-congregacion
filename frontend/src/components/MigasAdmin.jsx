/**
 * ARCHIVO: MigasAdmin.jsx
 * UBICACIÓN: frontend/src/components/MigasAdmin.jsx
 * DESCRIPCIÓN: Ruta de migas arriba de las pantallas de administración y de
 * "Gestión de personas", para volver sin usar el menú. App.jsx lo coloca una
 * sola vez encima de las rutas: las páginas no necesitan cambiar.
 *
 *  - Paneles del superadmin (solo él las ve):
 *      Configuración › Administración del sitio › <panel>
 *      (incluye Superadministradores, /admin/superadmins, y su Historial,
 *      /admin/superadmins/historial, que lleva una miga más)
 *  - Gestión de personas (superadmin y coordinador, secretario o servicio):
 *      Gestión de personas › Personas | Grupos | Encargados de departamentos
 *      | Nueva persona | Ficha | Editar | Historial de bloqueos
 *      "Nueva persona" abierta desde cargos (?volver=cargos) muestra
 *      Gestión de personas › Cargos de la congregación › Nueva persona.
 *
 * /admin/cargos dibuja sus propias migas dentro de la página (su contenido
 * tiene ancho propio). La pantalla de entrada /admin/sitio, también.
 *
 * ORIGEN: la ficha (y "Editar") pueden abrirse desde Personas, Grupos,
 * Superadministradores o el Historial de superadministradores. El enlace trae
 * ?volver=<origen> (ver lib/backOrigin.js) y tanto el botón "Volver a ..."
 * como las migas regresan a ese origen.
 *
 * BOTÓN VOLVER: cada pantalla que está dentro de otra (un nivel más abajo)
 * lleva debajo de las migas un botón "Volver a ..." que va a la pantalla
 * anterior (BotonVolver), siempre ARRIBA y alineado a la izquierda (el
 * contenedor lleva text-start: #root centra el texto). Se declara con
 * `volver: { r, to }` en migasDe(). Las pantallas que dibujan su propio botón
 * (Nueva persona, Cargos) no lo declaran. Las migas se mantienen siempre.
 *
 * Para sumar una pantalla: agregar una línea en migasDe(). Cada migas es
 * { r: [clave de traducción, texto en español], to?: ruta }; las que no
 * llevan `to` son solo texto. `ancho` es el ancho máximo de la pantalla, para
 * que las migas queden alineadas con su contenido (por defecto max-w-6xl).
 */

import { useContext } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AppContext } from "../context/AppContext";
import Migas from "./ui/Migas";
import BotonVolver from "./ui/BotonVolver";
import { backOriginFrom, backQuery } from "../lib/backOrigin";

const CONFIG = ["nav_config", "Configuración"];
const SITIO = ["nav_config_sitio", "Administración del sitio"];
const GRUPO = ["nav_group_personas", "Gestión de personas"];
const PERSONAS = ["nav_personas", "Personas"];
const CARGOS = ["nav_admin_cargos", "Cargos de la congregación"];
const SUPERS = ["nav_admin_superadmins", "Superadministradores"];
const SUPERS_HISTORIAL = [
  "nav_admin_superadmins_historial",
  "Historial de superadministradores",
];

// Migas de la pantalla de la que se llegó a una ficha (?volver=<origen>; ver
// lib/backOrigin.js). Después van la ficha (y "Editar", si corresponde).
const MIGAS_ORIGEN = {
  superadmins: [
    { r: CONFIG },
    { r: SITIO, to: "/admin/sitio" },
    { r: SUPERS, to: "/admin/superadmins" },
  ],
  "superadmins-historial": [
    { r: CONFIG },
    { r: SITIO, to: "/admin/sitio" },
    { r: SUPERS, to: "/admin/superadmins" },
    { r: SUPERS_HISTORIAL, to: "/admin/superadmins/historial" },
  ],
  grupos: [
    { r: GRUPO },
    { r: PERSONAS, to: "/personas" },
    { r: ["nav_personas_grupos", "Grupos"], to: "/personas/grupos" },
  ],
};

// Paneles que solo ve el superadmin.
const PANELES_SUPER = {
  "/admin/congregaciones": ["nav_admin_congregaciones", "Congregaciones"],
  "/admin/catalogo-motivos": [
    "nav_admin_catalogo_motivos",
    "Motivos de personas y cargos",
  ],
  "/admin/motivos": ["nav_admin_motivos", "Motivos de puestos"],
  "/admin/modulos": ["nav_admin_modules", "Módulos del sistema"],
  "/admin/superadmins": SUPERS,
};

// Ancho propio de algunos paneles (por defecto, max-w-6xl), para que las migas
// queden alineadas con su contenido.
const ANCHOS_PANELES = {
  "/admin/superadmins": "max-w-4xl",
  "/admin/superadmins/historial": "max-w-4xl",
};

// Devuelve { acceso: "super" | "encargado", items, ancho? } o null si la
// pantalla no lleva migas acá.
function migasDe(ruta, buscar) {
  // Historial de superadministradores: un nivel más abajo que la lista.
  if (ruta === "/admin/superadmins/historial") {
    return {
      acceso: "super",
      ancho: ANCHOS_PANELES[ruta],
      volver: { r: SUPERS, to: "/admin/superadmins" },
      items: [
        { r: CONFIG },
        { r: SITIO, to: "/admin/sitio" },
        { r: SUPERS, to: "/admin/superadmins" },
        { r: SUPERS_HISTORIAL },
      ],
    };
  }

  if (Object.hasOwn(PANELES_SUPER, ruta)) {
    return {
      acceso: "super",
      ancho: ANCHOS_PANELES[ruta],
      volver: { r: SITIO, to: "/admin/sitio" },
      items: [
        { r: CONFIG },
        { r: SITIO, to: "/admin/sitio" },
        { r: PANELES_SUPER[ruta] },
      ],
    };
  }

  if (ruta === "/personas") {
    return { acceso: "encargado", items: [{ r: GRUPO }, { r: PERSONAS }] };
  }
  if (ruta === "/personas/grupos") {
    return {
      acceso: "encargado",
      volver: { r: PERSONAS, to: "/personas" },
      items: [
        { r: GRUPO },
        { r: PERSONAS, to: "/personas" },
        { r: ["nav_personas_grupos", "Grupos"] },
      ],
    };
  }
  if (ruta === "/admin/encargados") {
    return {
      acceso: "encargado",
      items: [{ r: GRUPO }, { r: ["nav_admin_encargados", "Encargados de departamentos"] }],
    };
  }
  if (ruta === "/personas/nueva") {
    const params = new URLSearchParams(buscar);
    const nueva = { r: ["nav_personas_nueva", "Nueva persona"] };
    if (params.get("volver") === "cargos") {
      const cong = params.get("congregacion");
      const aCargos = cong
        ? `/admin/cargos?congregacion=${encodeURIComponent(cong)}`
        : "/admin/cargos";
      return {
        acceso: "encargado",
        ancho: "max-w-3xl",
        items: [{ r: GRUPO }, { r: CARGOS, to: aCargos }, nueva],
      };
    }
    return {
      acceso: "encargado",
      ancho: "max-w-3xl",
      items: [{ r: GRUPO }, { r: PERSONAS, to: "/personas" }, nueva],
    };
  }

  // Ficha y edición: vuelven a la pantalla de la que se llegó (?volver=...) o,
  // si no hay origen, a Personas.
  const origen = backOriginFrom(buscar);
  const sufijo = backQuery(buscar);
  const FICHA = ["nav_personas_ficha", "Ficha"];
  const EDITAR = ["nav_personas_editar", "Editar"];

  const ficha = /^\/personas\/(\d+)$/.exec(ruta);
  if (ficha) {
    return {
      acceso: "encargado",
      volver: origen
        ? { r: origen.label, to: origen.to }
        : { r: PERSONAS, to: "/personas" },
      items: origen
        ? [...MIGAS_ORIGEN[origen.key], { r: FICHA }]
        : [{ r: GRUPO }, { r: PERSONAS, to: "/personas" }, { r: FICHA }],
    };
  }
  const editar = /^\/personas\/(\d+)\/editar$/.exec(ruta);
  if (editar) {
    const aFicha = `/personas/${editar[1]}${sufijo}`;
    return {
      acceso: "encargado",
      volver: { r: FICHA, to: aFicha },
      items: origen
        ? [...MIGAS_ORIGEN[origen.key], { r: FICHA, to: aFicha }, { r: EDITAR }]
        : [
            { r: GRUPO },
            { r: PERSONAS, to: "/personas" },
            { r: FICHA, to: aFicha },
            { r: EDITAR },
          ],
    };
  }

  const acceso = /^\/personas\/(\d+)\/acceso$/.exec(ruta);
  if (acceso) {
    const aFicha = `/personas/${acceso[1]}${sufijo}`;
    const HISTORIAL = ["acc_historial", "Historial de bloqueos"];
    const base = origen
      ? MIGAS_ORIGEN[origen.key]
      : [{ r: GRUPO }, { r: PERSONAS, to: "/personas" }];
    return {
      acceso: "encargado",
      ancho: "max-w-3xl",
      volver: { r: FICHA, to: aFicha },
      items: [...base, { r: FICHA, to: aFicha }, { r: HISTORIAL }],
    };
  }

  return null;
}

function MigasAdmin() {
  const { t } = useTranslation();
  const { permisos } = useContext(AppContext);
  const { pathname, search } = useLocation();

  const ruta = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const migas = migasDe(ruta, search);
  if (!migas) return null;

  const permitido =
    migas.acceso === "super"
      ? permisos.es_superadmin
      : permisos.es_superadmin || permisos.es_encargado_general;
  if (!permitido) return null;

  return (
    <div
      className={`mx-auto w-full ${migas.ancho || "max-w-6xl"} px-4 sm:px-6 pt-4 text-start`}
    >
      <Migas
        items={migas.items.map(({ r, to }) => ({ label: t(r[0], r[1]), to }))}
      />
      {migas.volver && (
        <BotonVolver
          className="mt-3"
          to={migas.volver.to}
          destino={t(migas.volver.r[0], migas.volver.r[1])}
        />
      )}
    </div>
  );
}

export default MigasAdmin;