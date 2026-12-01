/**
 * ARCHIVO: controles.js
 * UBICACIÓN: frontend/src/lib/controles.js
 * DESCRIPCIÓN: Colores de los CONTROLES (campos de texto y bordes de botones).
 * AppContext.jsx los calcula para cada tema y horario y los escribe como
 * variables CSS:
 *   --color-jw-campo-fondo    fondo del campo: casi blanco con un tinte del
 *                             acento del tema (así no se ve oscuro en los
 *                             temas oscuros ni en la versión noche).
 *   --color-jw-campo-texto    texto oscuro que se lee sobre ese fondo.
 *   --color-jw-borde-control  borde de botones y campos, con contraste de al
 *                             menos 3:1 contra la tarjeta (criterio WCAG 1.4.11
 *                             para componentes de interfaz).
 *
 * Trabaja con colores hexadecimales (#rgb o #rrggbb), que es lo que usa
 * themeConfig.js. Si recibe otro formato, devuelve el color sin cambiarlo.
 */

const aRgb = (hex) => {
  const limpio = String(hex || "")
    .trim()
    .replace("#", "");
  const completo =
    limpio.length === 3
      ? limpio
          .split("")
          .map((c) => c + c)
          .join("")
      : limpio;
  if (!/^[0-9a-f]{6}$/i.test(completo)) return null;
  return [0, 2, 4].map((i) => parseInt(completo.slice(i, i + 2), 16));
};

const aHex = (rgb) =>
  "#" +
  rgb
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

/** Mezcla dos colores en sRGB (igual que color-mix de CSS). `peso` es la parte de `a` (0 a 1). */
export const mezclar = (a, b, peso) => {
  const ra = aRgb(a);
  const rb = aRgb(b);
  if (!ra || !rb) return a;
  return aHex(ra.map((v, i) => v * peso + rb[i] * (1 - peso)));
};

const luminancia = (rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Relación de contraste WCAG entre dos colores (1 a 21). */
export const contraste = (a, b) => {
  const ra = aRgb(a);
  const rb = aRgb(b);
  if (!ra || !rb) return 1;
  const la = luminancia(ra);
  const lb = luminancia(rb);
  const [alto, bajo] = la > lb ? [la, lb] : [lb, la];
  return (alto + 0.05) / (bajo + 0.05);
};

// Texto de los campos: casi negro (sobre el fondo casi blanco da más de 14:1).
export const TEXTO_CAMPO = "#1a1a1a";

/** Fondo del campo: 92 % blanco y 8 % del acento del tema. */
export const fondoCampo = (acento) => mezclar("#ffffff", acento, 0.92);

/**
 * Borde de los controles: el color de texto del tema mezclado con la tarjeta,
 * lo más suave posible que siga teniendo `minimo`:1 de contraste con la tarjeta.
 */
export const bordeControl = (texto, tarjeta, minimo = 3) => {
  for (let peso = 0.4; peso <= 1.001; peso += 0.05) {
    const candidato = mezclar(texto, tarjeta, peso);
    if (contraste(candidato, tarjeta) >= minimo) return candidato;
  }
  return texto;
};
