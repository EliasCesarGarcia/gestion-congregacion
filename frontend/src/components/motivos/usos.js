/**
 * ARCHIVO: usos.js
 * UBICACIÓN: frontend/src/components/motivos/usos.js
 * DESCRIPCIÓN: Constantes y funciones que comparten los componentes del
 * catálogo de motivos (FilaUso, TarjetaMotivo, DialogoMotivo y la página).
 * No dibuja nada: solo datos y cálculos.
 */

export const MAX_TEXTO = 100; // igual que el backend
export const MAX_ORDEN = 9999; // igual que el backend

// Usos que existen hoy (los mismos que acepta el backend). `cargo` = el uso
// sale siempre en orden alfabético y su número de orden no se usa.
export const USOS = [
  { id: "personas.alta", clave: "mc_uso_alta", texto: "Alta de persona", cargo: false },
  { id: "personas.baja", clave: "mc_uso_baja", texto: "Baja de persona", cargo: false },
  { id: "personas.grupo", clave: "mc_uso_grupo", texto: "Cambio de grupo", cargo: false },
  { id: "personas.cargo_alta", clave: "mc_uso_cargo_alta", texto: "Alta de cargo", cargo: true },
  { id: "personas.cargo_baja", clave: "mc_uso_cargo_baja", texto: "Baja de cargo", cargo: true },
  { id: "personas.bloqueo", clave: "mc_uso_bloqueo", texto: "Bloqueo de acceso", cargo: false },
];

// Columnas de los usos: Uso, Estado, Orden y Acciones. Las tres últimas son
// fijas para que las columnas de todas las filas queden alineadas entre sí.
export const COLUMNAS_MD = "md:grid-cols-[minmax(0,1fr)_9rem_5rem_9rem]";

// Para buscar sin importar tildes, mayúsculas ni espacios de más.
export const sinTildes = (texto) =>
  String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// Posición de un uso en la lista USOS (para ordenar las filas de un motivo).
export const posicionUso = (uso) => {
  const i = USOS.findIndex((u) => u.id === uso);
  return i === -1 ? USOS.length : i;
};

// Nombre de un uso en el idioma de la persona.
export const nombreDeUso = (id, t) => {
  const def = USOS.find((u) => u.id === id);
  return def ? t(def.clave, def.texto) : id;
};

// Usos conocidos que el motivo todavía no tiene.
export const usosFaltantes = (motivo) =>
  USOS.filter((u) => !motivo.usos.some((x) => x.uso === u.id));

// Orden de un motivo nuevo en un uso: uno más que el mayor de esa lista
// (los usos de cargos no usan el número de orden).
export const ordenSiguiente = (idUso, motivos) => {
  const def = USOS.find((u) => u.id === idUso);
  if (!def || def.cargo) return 0;
  const ordenes = motivos
    .flatMap((m) => m.usos)
    .filter((u) => u.uso === idUso)
    .map((u) => u.orden);
  if (ordenes.length === 0) return 1;
  return Math.min(MAX_ORDEN, Math.max(...ordenes) + 1);
};
