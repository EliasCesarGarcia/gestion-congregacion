/**
 * ARCHIVO: colores.js
 * UBICACIÓN: frontend/src/lib/colores.js
 *
 * DESCRIPCIÓN PARA NO PROGRAMADORES:
 * Calcula qué tan legible es un texto sobre un fondo (el "contraste" que usa
 * el estándar internacional WCAG) y, si el texto elegido por un tema no se
 * lee bien, escoge solo entre negro y blanco el que mejor se lea.
 * Lo usa AppContext.jsx para que ningún tema ni horario deje textos ilegibles,
 * aunque alguien cargue una paleta mal pensada (también los temas futuros).
 *
 * Referencia del contraste (WCAG 2.2):
 *   4,5 : 1  mínimo para texto normal (nivel AA)
 *   3   : 1  mínimo para texto grande o en negrita y para íconos
 */

export const NEGRO = "#111111";
export const BLANCO = "#ffffff";

/** Convierte "#abc" o "#aabbcc" en [r, g, b]; devuelve null si no es válido. */
function aRgb(hex) {
  let h = String(hex ?? "")
    .trim()
    .replace("#", "");
  if (h.length === 3) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

/** Luminancia relativa (0 = negro, 1 = blanco), según WCAG. */
export function luminancia(hex) {
  const rgb = aRgb(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((valor) => {
    const c = valor / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contraste entre dos colores (de 1 a 21). Devuelve null si alguno no es válido. */
export function contraste(a, b) {
  const la = luminancia(a);
  const lb = luminancia(b);
  if (la === null || lb === null) return null;
  const [claro, oscuro] = la >= lb ? [la, lb] : [lb, la];
  return (claro + 0.05) / (oscuro + 0.05);
}

/** true si el color es oscuro (el punto medio entre negro y blanco es 0,179). */
export function esOscuro(hex) {
  const l = luminancia(hex);
  return l !== null && l < 0.179;
}

/**
 * Devuelve un color de texto legible sobre TODOS los fondos indicados.
 * - Si el color preferido (el del tema) ya llega al mínimo, se respeta tal cual.
 * - Si no, se elige entre negro y blanco el de mayor contraste (el peor caso
 *   entre todos los fondos).
 * - Si algún color no se puede medir (por ejemplo "rgba(...)"), se respeta el
 *   preferido: es mejor no tocar que corregir a ciegas.
 */
export function textoLegible(preferido, fondos, minimo = 4.5) {
  const lista = Array.isArray(fondos) ? fondos : [fondos];
  const medidas = lista.map((fondo) => contraste(preferido, fondo));
  if (medidas.some((m) => m === null)) return preferido;
  if (medidas.every((m) => m >= minimo)) return preferido;

  const peorCaso = (candidato) =>
    Math.min(...lista.map((fondo) => contraste(candidato, fondo)));
  return peorCaso(NEGRO) >= peorCaso(BLANCO) ? NEGRO : BLANCO;
}

/**
 * Elige, de una lista ORDENADA de candidatos, el primero que se lee bien
 * (contraste mínimo) sobre TODOS los fondos. Se usa para colores que deben
 * conservar su tono, como el rojo de errores: se prueba primero el más parecido
 * al original y, si el tema es oscuro, los rojos más claros.
 * - Si el color preferido ya se lee bien, se respeta tal cual.
 * - Si ningún candidato llega al mínimo, devuelve el de mayor contraste.
 * - Si algún color no se puede medir, se respeta el preferido.
 */
export function primerColorLegible(preferido, fondos, candidatos, minimo = 4.5) {
  const lista = Array.isArray(fondos) ? fondos : [fondos];
  const peorCaso = (color) =>
    Math.min(...lista.map((fondo) => contraste(color, fondo)));
  if (lista.some((fondo) => contraste(preferido, fondo) === null)) {
    return preferido;
  }
  if (peorCaso(preferido) >= minimo) return preferido;

  const bueno = candidatos.find((c) => peorCaso(c) >= minimo);
  if (bueno) return bueno;
  return candidatos.reduce(
    (mejor, c) => (peorCaso(c) > peorCaso(mejor) ? c : mejor),
    candidatos[0],
  );
}
