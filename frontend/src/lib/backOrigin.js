/**
 * ARCHIVO: backOrigin.js
 * UBICACIÓN: frontend/src/lib/backOrigin.js
 * DESCRIPCIÓN: Recuerda DESDE QUÉ PANTALLA se llegó a una pantalla compartida
 * (por ejemplo, la ficha de una persona), para que "Volver" y las migas
 * regresen a esa pantalla y no a una fija.
 *
 * Cómo funciona: el enlace lleva `?volver=<origen>` en la dirección
 * (por ejemplo, /personas/41?volver=superadmins). Se guarda en la dirección y
 * no en memoria, así sobrevive a recargar la página y a pasar de la ficha a
 * "Editar" y volver (los enlaces siguientes arrastran el mismo `?volver=`).
 * Solo valen los orígenes de BACK_ORIGINS; cualquier otro valor se ignora.
 *
 * REGLA DEL PROYECTO: toda pantalla que enlace a una pantalla compartida debe
 * agregar `?volver=<su origen>`. Para sumar un origen nuevo: agregarlo a
 * BACK_ORIGINS y, si lleva migas propias, a MIGAS_ORIGEN en MigasAdmin.jsx.
 * (El `?volver=cargos` de "Nueva persona" es anterior y lo maneja esa pantalla.)
 *
 * Orígenes: superadmins (lista de Superadministradores), superadmins-historial
 * (pantalla del Historial de superadministradores) y grupos.
 *
 * Funciones:
 *  - backOriginFrom(search): el origen { key, to, label: [clave, español] } o null.
 *  - backQuery(search): "?volver=<origen>" para arrastrarlo en el enlace
 *    siguiente, o "" si no hay origen.
 */

export const BACK_ORIGINS = {
  superadmins: {
    to: "/admin/superadmins",
    label: ["nav_admin_superadmins", "Superadministradores"],
  },
  "superadmins-historial": {
    to: "/admin/superadmins/historial",
    label: [
      "nav_admin_superadmins_historial",
      "Historial de superadministradores",
    ],
  },
  grupos: {
    to: "/personas/grupos",
    label: ["nav_personas_grupos", "Grupos"],
  },
};

export function backOriginFrom(search) {
  const key = new URLSearchParams(search || "").get("volver");
  return key && Object.hasOwn(BACK_ORIGINS, key)
    ? { key, ...BACK_ORIGINS[key] }
    : null;
}

export function backQuery(search) {
  const origen = backOriginFrom(search);
  return origen ? `?volver=${origen.key}` : "";
}