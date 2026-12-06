/**
 * ARCHIVO: TituloSeccion.jsx
 * UBICACIÓN: frontend/src/components/ui/TituloSeccion.jsx
 * DESCRIPCIÓN: Título de una sección o tarjeta (Contacto, Situación, Registro,
 * Altas y bajas...). En mayúsculas, con letra espaciada y una línea de color
 * debajo, para que se distinga bien del contenido. Usa solo variables de tema
 * (jw-*), así que sigue los temas y horarios.
 * No lleva margen propio: el margen lo pone quien lo usa.
 *
 * Alineación (prop `alinear`):
 *  - "centro" (por defecto): título centrado, como en las tarjetas y fichas.
 *  - "inicio": alineado al inicio (a la izquierda; a la derecha en idiomas de
 *    derecha a izquierda). Se usa para los subtítulos dentro de un panel que
 *    ya está dentro de una tarjeta (por ejemplo, los datos de un superadmin).
 */

function TituloSeccion({
  children,
  className = "",
  alinear = "centro",
  ...resto
}) {
  const alineacion = alinear === "inicio" ? "text-start" : "text-center";
  return (
    <h2
      className={`${alineacion} text-sm font-semibold uppercase tracking-widest text-jw-text-main pb-2 border-b-2 border-jw-accent/60 ${className}`}
      {...resto}
    >
      {children}
    </h2>
  );
}

export default TituloSeccion;
