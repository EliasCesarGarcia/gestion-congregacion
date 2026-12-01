/**
 * ARCHIVO: themeConfig.js
 * UBICACIÓN: frontend/src/config/themeConfig.js
 *
 * DESCRIPCIÓN PARA NO PROGRAMADORES:
 * REGISTRO ÚNICO DE TEMAS. Cada tema se declara UNA sola vez, acá, con todo lo
 * que lo define: nombre, ícono, colores de los tres horarios (mañana, tarde y
 * noche), imágenes de fondo y ajustes del fondo. De este archivo leen:
 *   - AppContext.jsx (aplica el tema y el horario a toda la página),
 *   - ConfiguracionPage.jsx (la lista de temas y la previsualización),
 *   - index.css (por medio de variables; ya no tiene una regla por tema).
 *
 * PARA AGREGAR UN TEMA: copiar un bloque de TEMAS, cambiar su `id` (único, sin
 * espacios ni mayúsculas) y completar los campos. No hace falta tocar nada más
 * (salvo, si el ícono es nuevo, sumarlo a ICONOS en ConfiguracionPage.jsx y
 * agregar el nombre del tema en translation.json).
 *
 * CAMPOS DE CADA TEMA
 *   id           identificador que se guarda en el navegador (no cambiarlo
 *                en un tema existente: la gente lo tiene guardado).
 *   nombre       { clave, defecto }: clave de traducción y texto en español.
 *   descripcion  (opcional) una línea bajo el nombre, con el mismo formato.
 *   icono        nombre del ícono de lucide-react (ver ICONOS en la pantalla).
 *   efecto       etiqueta interna (data-theme en <html>).
 *   resplandor   true = el encabezado de los menús lleva un resplandor.
 *   paleta       colores de manana, tarde y noche.
 *   imagenes     null si el tema no tiene fotos; si las tiene, para cada
 *                horario { pc: horizontal, movil: vertical } con la ruta.
 *   fondo        null o { base, filtro, opacidad }: color de base detrás de la
 *                foto y su filtro/opacidad. Con null se usan los valores comunes.
 *
 * Los colores de la paleta no necesitan ser perfectos en contraste: AppContext
 * corrige solo los textos que no se lean bien (ver lib/colores.js).
 */

export const HORARIOS = ["manana", "tarde", "noche"];
export const TEMA_POR_DEFECTO = "default";

const NOMBRE_ARCHIVO_HORARIO = {
  manana: "morning",
  tarde: "afternoon",
  noche: "night",
};

// Arma las 6 rutas de un tema (3 horarios x PC/celular) a partir del prefijo
// de sus archivos: public/images/themes/<prefijo>-pc-body-morning.webp, etc.
function imagenesDeTema(prefijo) {
  return Object.fromEntries(
    HORARIOS.map((horario) => [
      horario,
      {
        pc: `/images/themes/${prefijo}-pc-body-${NOMBRE_ARCHIVO_HORARIO[horario]}.webp`,
        movil: `/images/themes/${prefijo}-movil-body-${NOMBRE_ARCHIVO_HORARIO[horario]}.webp`,
      },
    ]),
  );
}

// ==========================================================
// CATÁLOGO DE TEMAS (el orden es el de la lista en Configuración)
// ==========================================================
export const TEMAS = [
  {
    id: "default",
    nombre: { clave: "theme_default", defecto: "Automático" },
    descripcion: { clave: "theme_default_desc", defecto: "Cambia según la hora del día" },
    icono: "SunMoon",
    efecto: "none",
    resplandor: false,
    paleta: {
      manana: {
        navy: "#33558b",
        blue: "#4a6da7",
        accent: "#8eb4f5",
        body: "#f0f4f8",
        card: "#ffffff",
        text_main: "#1a1a1a",
        text_light: "#ffffff",
        border: "#d1d1d1",
      },
      tarde: {
        navy: "#3e4a59",
        blue: "#5c6b7d",
        accent: "#a1b4c7",
        body: "#f5f7fa",
        card: "#ffffff",
        text_main: "#1a1a1a",
        text_light: "#ffffff",
        border: "#cfd8dc",
      },
      noche: {
        navy: "#1a335a",
        blue: "#214382",
        accent: "#4a6da7",
        body: "#f5f5f5",
        card: "#ffffff",
        text_main: "#1a1a1a",
        text_light: "#ffffff",
        border: "#d1d1d1",
      },
    },
    imagenes: null,
    fondo: null,
  },
  {
    id: "oceano",
    nombre: { clave: "theme_ocean", defecto: "Océano" },
    icono: "Waves",
    efecto: "wave",
    resplandor: false,
    paleta: {
      manana: {
        navy: "#1caab8",
        blue: "#00838f",
        accent: "#00bcd4",
        body: "#e0f7fa",
        card: "#ffffff",
        text_main: "#000512",
        text_light: "#ffffff",
        border: "#b2ebf2",
      },
      tarde: {
        navy: "#10597d",
        blue: "#10597d",
        accent: "#10597d",
        body: "#e0f2f1",
        card: "#f0fbfc",
        text_main: "#1a1a1a",
        text_light: "#f0f2f5",
        border: "#b2dfdb",
      },
      noche: {
        navy: "#001a23",
        blue: "#00acc1",
        accent: "#26c6da",
        body: "#000a12",
        card: "#001a23",
        text_main: "#ffffff",
        text_light: "#ffffff",
        border: "#004d66",
      },
    },
    imagenes: imagenesDeTema("oceano"),
    fondo: {
      base: "#000512",
      filtro: "brightness(0.9) contrast(1.1) saturate(1.1)",
      opacidad: 0.7,
    },
  },
  {
    id: "otono",
    nombre: { clave: "theme_autumn", defecto: "Otoño" },
    icono: "Leaf",
    efecto: "leaves",
    resplandor: false,
    paleta: {
      manana: {
        navy: "#cf4900", // oscurecido (era #e65100) para llegar a 4,5:1 con texto blanco
        blue: "#ef6c00",
        accent: "#ffa726",
        body: "#fff3e0",
        card: "#ffffff",
        text_main: "#5d4037",
        text_light: "#ffffff",
        border: "#ffe0b2",
      },
      tarde: {
        navy: "#5d4037",
        blue: "#8d6e63",
        accent: "#d84315",
        body: "#efebe9",
        card: "#ffffff",
        text_main: "#3e2723",
        text_light: "#ffffff",
        border: "#d7ccc8",
      },
      noche: {
        navy: "#3e2723",
        blue: "#ff8a65",
        accent: "#ff7043",
        body: "#1a1110",
        card: "#271c19",
        text_main: "#faede8",
        text_light: "#ffffff",
        border: "#5d4037",
      },
    },
    imagenes: imagenesDeTema("otono"),
    fondo: {
      base: "#1a1110",
      filtro: "contrast(1.1) brightness(1) saturate(1.2)",
      opacidad: 0.8,
    },
  },
  {
    id: "oscuro",
    nombre: { clave: "theme_dark", defecto: "Noche" },
    icono: "Moon",
    efecto: "neon",
    resplandor: true,
    paleta: {
      manana: {
        navy: "#212121",
        blue: "#424242",
        accent: "#00e676",
        body: "#121212",
        card: "#1e1e1e",
        text_main: "#e0e0e0",
        text_light: "#ffffff",
        border: "#424242",
      },
      tarde: {
        navy: "#121212",
        blue: "#1f1f1f",
        accent: "#2d9ffc",
        body: "#000000",
        card: "#1e1e1e",
        text_main: "#f5f5f5",
        text_light: "#ffffff",
        border: "#333333",
      },
      noche: {
        navy: "#000000",
        blue: "#111111",
        accent: "#2256f2",
        body: "#000000",
        card: "#0a0a0a",
        text_main: "#ffffff",
        text_light: "#ffffff",
        border: "#222222",
      },
    },
    imagenes: imagenesDeTema("noche"),
    fondo: {
      base: "#000000",
      filtro: "contrast(1.2) brightness(0.9)",
      opacidad: 0.85,
    },
  },
  {
    id: "solar",
    nombre: { clave: "theme_solar", defecto: "Verano" },
    icono: "Sun",
    efecto: "sun",
    resplandor: false,
    paleta: {
      manana: {
        navy: "#f9a825",
        blue: "#fbc02d",
        accent: "#ffee58",
        body: "#fffde7",
        card: "#ffffff",
        text_main: "#f57f17",
        text_light: "#ffffff",
        border: "#fff59d",
      },
      tarde: {
        navy: "#f57f17",
        blue: "#f9a825",
        accent: "#ffb300",
        body: "#fff8e1",
        card: "#ffffff",
        text_main: "#e65100",
        text_light: "#ffffff",
        border: "#ffecb3",
      },
      noche: {
        // Atardecer de verano: el sol ya se puso y el cielo queda vino oscuro
        // con un último resplandor coral. Texto blanco para leer bien.
        // Alternativas (cambiar estos ocho colores):
        //  B carbón con naranja quemado: navy #b34700, blue #d35400,
        //    accent #ff9e40, body #100f0e, card #1c1a19, border #3a3633
        //  C crepúsculo índigo con coral: navy #3b3a8c, blue #4c4bb0,
        //    accent #ff8a7a, body #0d0f26, card #181b3a, border #2f3466
        navy: "#a33a4f",
        blue: "#b8445a",
        accent: "#ff7a6b",
        body: "#14080f",
        card: "#24101b",
        text_main: "#ffffff",
        text_light: "#ffffff",
        border: "#4a2433",
      },
    },
    imagenes: null,
    fondo: null,
  },
  {
    id: "retro",
    nombre: { clave: "theme_retro", defecto: "Retro" },
    icono: "Terminal",
    efecto: "retro",
    resplandor: false,
    paleta: {
      manana: {
        navy: "#4a148c",
        blue: "#7b1fa2",
        accent: "#ff4081",
        body: "#f3e5f5",
        card: "#ffffff",
        text_main: "#4a148c",
        text_light: "#ffffff",
        border: "#e1bee7",
      },
      tarde: {
        navy: "#2a0845",
        blue: "#6441a5",
        accent: "#00e5ff",
        body: "#120024",
        card: "#240b36",
        text_main: "#ffffff",
        text_light: "#ffffff",
        border: "#4a148c",
      },
      noche: {
        navy: "#120024",
        blue: "#2a0845",
        accent: "#d500f9",
        body: "#000000",
        card: "#120024",
        text_main: "#ffffff", // blanco (antes #ea80fc: magenta saturado sobre violeta)
        text_light: "#ffffff",
        border: "#311b92",
      },
    },
    imagenes: null,
    fondo: null,
  },
  {
    id: "primavera",
    nombre: { clave: "theme_spring", defecto: "Primavera" },
    icono: "Flower2",
    efecto: "spring",
    resplandor: false,
    paleta: {
      manana: {
        navy: "#2e7d32",
        blue: "#4caf50",
        accent: "#81c784",
        body: "#f1f8e9",
        card: "#ffffff",
        text_main: "#1b5e20",
        text_light: "#ffffff",
        border: "#c8e6c9",
      },
      tarde: {
        navy: "#00695c",
        blue: "#00897b",
        accent: "#4db6ac",
        body: "#e0f2f1",
        card: "#ffffff",
        text_main: "#004d40",
        text_light: "#ffffff",
        border: "#b2dfdb",
      },
      noche: {
        navy: "#1b5e20",
        blue: "#66bb6a",
        accent: "#81c784",
        body: "#0d1a0e",
        card: "#162e18",
        text_main: "#ffffff", // blanco (antes #a5d6a7: verde sobre verde, cansaba la vista)
        text_light: "#ffffff",
        border: "#2e7d32",
      },
    },
    imagenes: null,
    fondo: null,
  },
];

// ==========================================================
// CONSULTAS (lo único que debe usar el resto del código)
// ==========================================================
const TEMAS_POR_ID = new Map(TEMAS.map((tema) => [tema.id, tema]));

/** El tema con ese id, o null si no existe (por ejemplo, uno ya quitado). */
export const temaPorId = (id) => TEMAS_POR_ID.get(id) ?? null;

/** El tema con ese id; si no existe, el tema por defecto (nunca devuelve null). */
export const resolverTema = (id) =>
  TEMAS_POR_ID.get(id) ?? TEMAS_POR_ID.get(TEMA_POR_DEFECTO);

/** Colores de un tema en un horario. */
export const paletaDe = (id, horario) => resolverTema(id).paleta[horario];

/** Imágenes { pc, movil } de un tema en un horario, o null si no tiene. */
export const imagenesDe = (id, horario) =>
  resolverTema(id).imagenes?.[horario] ?? null;
