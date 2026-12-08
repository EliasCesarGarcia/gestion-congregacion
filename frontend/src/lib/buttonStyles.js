/**
 * ARCHIVO: buttonStyles.js
 * UBICACIÓN: frontend/src/lib/buttonStyles.js
 * DESCRIPCIÓN: Clases de estilo COMPARTIDAS por todos los botones del sitio
 * (Boton, BotonVolver y las pestañas). Están acá, y no dentro de Boton.jsx,
 * para que un cambio de aspecto se haga en un solo lugar y llegue a todas las
 * ventanas.
 *
 * REGLA DE COLOR: todo botón lleva un relleno con el tinte del COLOR DE ACENTO
 * DEL TEMA (jw-accent, que cambia con el tema y el horario) y un borde del
 * mismo color mezclado con el texto, para que se vea que es un botón y no un
 * dato ni una tarjeta, en cualquier tema y horario. Las tarjetas y los campos
 * no llevan ese tinte. El botón principal va relleno con el color del tema
 * (jw-navy); el de peligro, con un tinte del rojo del tema; el de éxito, con
 * un tinte verde (acciones positivas: dar de alta, reactivar).
 *
 * REGLA DE TEXTO: el texto de un botón NUNCA baja de renglón (NO_PARTIR). En
 * el celular el texto y el relleno son un poco menores (text-xs, px-2.5) para
 * que varios botones entren en una fila (ver GrupoBotones).
 *
 * Solo usa variables de tema (jw-*). Los tamaños son rem (escalan con el
 * ajuste de tamaño de texto).
 */

// Forma, tamaño y movimiento (igual para todos). Más chico en celular.
export const CLASE_BASE =
  "inline-flex items-center justify-center gap-2 rounded-control px-2.5 sm:px-4 py-2 min-h-10 text-center text-xs sm:text-sm font-medium leading-tight transition duration-200 ease-apple active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jw-foco disabled:opacity-40 disabled:pointer-events-none";

// El texto de un botón no baja de renglón (se suma a CLASE_BASE en Boton y en
// las pestañas; el botón "Volver" puede partir su texto y no lo usa).
export const NO_PARTIR = "whitespace-nowrap";

// Relleno y borde con el tinte del acento (botón "suave" y pestañas).
export const COLOR_TINTE =
  "bg-[color-mix(in_srgb,var(--color-jw-card)_78%,var(--color-jw-accent))] text-jw-text-main border border-[color-mix(in_srgb,var(--color-jw-accent)_65%,var(--color-jw-text-main))] shadow-tarjeta hover:bg-[color-mix(in_srgb,var(--color-jw-card)_62%,var(--color-jw-accent))] hover:shadow-flotante active:bg-[color-mix(in_srgb,var(--color-jw-card)_48%,var(--color-jw-accent))]";

// Botón de filtro / interruptor (aria-pressed): relleno pleno con el color del tema.
export const ESTADO_PRESIONADO =
  "aria-pressed:bg-jw-navy aria-pressed:text-jw-text-light aria-pressed:border-jw-foco aria-pressed:ring-2 aria-pressed:ring-jw-foco/50 aria-pressed:font-semibold aria-pressed:hover:brightness-110";

// Pestaña elegida (aria-selected): igual que el botón de filtro.
export const ESTADO_ELEGIDO =
  "aria-selected:bg-jw-navy aria-selected:text-jw-text-light aria-selected:border-jw-foco aria-selected:ring-2 aria-selected:ring-jw-foco/50 aria-selected:font-semibold aria-selected:hover:brightness-110";

export const VARIANTES = {
  primario:
    "bg-jw-navy text-jw-text-light border border-jw-borde-control hover:brightness-110 hover:shadow-flotante hover:ring-2 hover:ring-jw-accent/40 active:brightness-95 active:shadow-none",
  suave: `${COLOR_TINTE} ${ESTADO_PRESIONADO}`,
  peligro:
    "bg-[color-mix(in_srgb,var(--color-jw-card)_90%,var(--color-jw-peligro))] text-jw-peligro border border-jw-peligro shadow-tarjeta hover:bg-[color-mix(in_srgb,var(--color-jw-card)_78%,var(--color-jw-peligro))] hover:shadow-flotante active:bg-[color-mix(in_srgb,var(--color-jw-card)_66%,var(--color-jw-peligro))]",
  exito:
    "bg-[color-mix(in_srgb,var(--color-jw-card)_86%,#16a34a)] text-jw-text-main border border-green-600 shadow-tarjeta hover:bg-[color-mix(in_srgb,var(--color-jw-card)_72%,#16a34a)] hover:shadow-flotante active:bg-[color-mix(in_srgb,var(--color-jw-card)_58%,#16a34a)]",
};