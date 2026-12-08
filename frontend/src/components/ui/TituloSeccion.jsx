/**
 * ARCHIVO: TituloSeccion.jsx
 * UBICACIÓN: frontend/src/components/ui/TituloSeccion.jsx
 * DESCRIPCIÓN: Título de una sección o tarjeta (Titulares, Vigentes, Contacto,
 * Situación...). Para que se distinga del texto de abajo: letra más grande y
 * en negrita, una barra de color al inicio (color de foco del tema), una línea
 * debajo y, si se pasa, un contador (por ejemplo "Vigentes  2"). Usa solo
 * variables de tema (jw-*), así que sigue los temas y horarios.
 * No lleva margen propio: el margen lo pone quien lo usa.
 *
 * Alineación (prop `alinear`):
 *  - "centro" (por defecto): título centrado, como en las tarjetas y fichas.
 *  - "inicio": alineado al inicio (a la izquierda; a la derecha en idiomas de
 *    derecha a izquierda). Se usa en los listados y en los subtítulos dentro de
 *    un panel que ya está dentro de una tarjeta.
 *
 * Props: children (el texto), alinear, contador (número o texto opcional),
 * className; el resto (por ejemplo `id`) pasa al <h2>.
 */

function TituloSeccion({
  children,
  className = "",
  alinear = "centro",
  contador,
  ...resto
}) {
  const alineacion =
    alinear === "inicio" ? "justify-start text-start" : "justify-center text-center";
  return (
    <h2
      className={`flex items-center gap-3 ${alineacion} text-base sm:text-lg font-bold leading-tight tracking-tight text-jw-text-main pb-2 border-b-2 border-jw-accent/60 ${className}`}
      {...resto}
    >
      <span
        aria-hidden="true"
        className="h-5 w-1.5 shrink-0 rounded-full bg-jw-foco"
      />
      <span className="min-w-0 break-words">{children}</span>
      {contador !== undefined && contador !== null && (
        <span className="inline-flex min-w-7 shrink-0 items-center justify-center rounded-full border border-jw-borde-control bg-jw-fondo-campo px-2 py-0.5 text-xs font-semibold tabular-nums text-jw-text-main">
          {contador}
        </span>
      )}
    </h2>
  );
}

export default TituloSeccion;