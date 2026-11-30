/**
 * ARCHIVO: Tarjeta.jsx
 * UBICACIÓN: frontend/src/components/ui/Tarjeta.jsx
 * DESCRIPCIÓN: Contenedor base: fondo de tarjeta, borde fino y esquinas amplias.
 * P4: esquinas y sombra de los tokens de diseño (rounded-tarjeta, shadow-tarjeta)
 * y color de texto propio del tema.
 * El texto de adentro va siempre alineado a la izquierda (text-start), también
 * en idiomas de derecha a izquierda; solo los títulos de sección se centran.
 */

function Tarjeta({ className = "", children, ...resto }) {
  return (
    <section
      className={`bg-jw-card border border-jw-borde-suave rounded-tarjeta shadow-tarjeta p-5 text-start text-jw-text-main ${className}`}
      {...resto}
    >
      {children}
    </section>
  );
}

export default Tarjeta;
