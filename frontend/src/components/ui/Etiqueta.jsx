/**
 * ARCHIVO: Etiqueta.jsx
 * UBICACIÓN: frontend/src/components/ui/Etiqueta.jsx
 * DESCRIPCIÓN: Etiqueta pequeña de estado. Tonos: neutro, ok, aviso y error.
 *
 * P4 (legibilidad): todos los tonos llevan fondo SÓLIDO (el de la tarjeta
 * mezclado con un poco del color del tono). Antes eran transparentes o con un
 * tinte del 10 %, y sobre la foto del tema el texto no se leía. El texto usa
 * siempre el color de texto del tema. "error" usa el rojo ajustado del tema.
 */

const TONOS = {
  neutro: "bg-jw-card border-jw-border text-jw-text-main",
  ok: "bg-[color-mix(in_srgb,var(--color-jw-card)_86%,#16a34a)] border-green-600/50 text-jw-text-main",
  aviso:
    "bg-[color-mix(in_srgb,var(--color-jw-card)_86%,#f59e0b)] border-amber-500/50 text-jw-text-main",
  error:
    "bg-[color-mix(in_srgb,var(--color-jw-card)_86%,var(--color-jw-peligro))] border-jw-peligro/50 text-jw-text-main",
};

function Etiqueta({ tono = "neutro", children }) {
  return (
    <span
      className={`inline-block text-xs font-medium border rounded-full px-2.5 py-0.5 ${TONOS[tono] || TONOS.neutro}`}
    >
      {children}
    </span>
  );
}

export default Etiqueta;
