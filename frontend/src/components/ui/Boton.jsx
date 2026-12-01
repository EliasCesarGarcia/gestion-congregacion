/**
 * ARCHIVO: Boton.jsx
 * UBICACIÓN: frontend/src/components/ui/Boton.jsx
 * DESCRIPCIÓN: Botón compartido. Variantes: primario, suave y peligro.
 * Solo usa variables de tema (jw-*), así que sigue los temas y horarios.
 * "peligro" usa --color-jw-peligro: un rojo que AppContext ajusta para que se
 * lea sobre la tarjeta de cada tema (claro u oscuro).
 *
 * P4 (legibilidad): "suave" y "peligro" ahora llevan FONDO PROPIO (el de la
 * tarjeta). Antes solo tenían borde y, sobre la foto del tema, el texto no se
 * leía. El hover también es un color sólido (no translúcido).
 *
 * HOVER (estilo Apple / Material / Fluent): el botón suave se tiñe con el
 * acento del tema y marca el borde; el primario se ilumina, suma un halo y una
 * sombra; el de peligro se tiñe de rojo. Al presionar, un tono más fuerte.
 * Los colores salen de los tokens jw-hover / jw-presionado de index.css.
 *
 * T1 (bordes visibles): todos los botones llevan un borde que se nota como
 * borde de botón en cualquier tema y horario. "primario" y "suave" usan
 * --color-jw-borde-control (3:1 o más contra la tarjeta; en los temas oscuros
 * el azul del botón primario casi se confunde con la tarjeta, y el borde lo
 * separa) y "peligro" usa su rojo pleno. El botón de filtro activo suma un
 * anillo del color de foco, porque en los temas oscuros el relleno navy se
 * parece a la tarjeta.
 *
 * Botón de filtro / interruptor: pasarle aria-pressed={true|false}. Cuando es
 * true se rellena con el color del tema (jw-navy) y el texto claro, y los
 * lectores de pantalla lo anuncian como "activado".
 *   <Boton variante="suave" aria-pressed={filtro === "todos"}>Todos</Boton>
 */

const VARIANTES = {
  primario:
    "bg-jw-navy text-jw-text-light border border-jw-borde-control hover:brightness-110 hover:shadow-flotante hover:ring-2 hover:ring-jw-accent/40 active:brightness-95 active:shadow-none",
  suave:
    "bg-jw-card text-jw-text-main border border-jw-borde-control hover:bg-jw-hover hover:border-jw-foco/70 hover:shadow-tarjeta active:bg-jw-presionado aria-pressed:bg-jw-navy aria-pressed:text-jw-text-light aria-pressed:border-jw-foco aria-pressed:ring-2 aria-pressed:ring-jw-foco/50 aria-pressed:font-semibold aria-pressed:hover:brightness-110",
  peligro:
    "bg-jw-card text-jw-peligro border border-jw-peligro hover:bg-[color-mix(in_srgb,var(--color-jw-card),var(--color-jw-peligro)_16%)] hover:border-jw-peligro hover:shadow-tarjeta active:bg-[color-mix(in_srgb,var(--color-jw-card),var(--color-jw-peligro)_26%)]",
};

function Boton({
  variante = "primario",
  icono: Icono,
  type = "button",
  className = "",
  children,
  ...resto
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-control px-4 py-2 min-h-10 text-sm font-medium transition duration-200 ease-apple active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jw-foco disabled:opacity-40 disabled:pointer-events-none ${VARIANTES[variante] || VARIANTES.primario} ${className}`}
      {...resto}
    >
      {Icono && <Icono className="w-4 h-4 shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

export default Boton;
