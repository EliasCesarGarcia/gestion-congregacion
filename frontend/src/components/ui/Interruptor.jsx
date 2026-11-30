/**
 * ARCHIVO: Interruptor.jsx
 * UBICACIÓN: frontend/src/components/ui/Interruptor.jsx
 * DESCRIPCIÓN: Interruptor de encendido/apagado (estilo iOS). Es un botón con
 * role="switch", así que los lectores de pantalla lo anuncian como "activado" o
 * "desactivado". Solo usa variables de tema (jw-*), por eso se ve bien en todos
 * los temas y horarios.
 *
 *  - Encendido: pista con el color de foco del tema (jw-foco) y perilla del
 *    color de la tarjeta.
 *  - Apagado: pista de campo, borde y perilla en gris del tema (jw-texto-tenue),
 *    con contraste suficiente (no depende solo del color: la perilla cambia de
 *    lado).
 *  - La perilla se mueve con margen lógico (ms-), así que en idiomas de derecha
 *    a izquierda se mueve hacia el otro lado sin cambios.
 *
 * El interruptor NO guarda su estado: lo recibe en `activo` y avisa con
 * `onChange`. Quien lo usa decide qué pasa (por ejemplo, pedir confirmación y
 * recién después cambiar el dato).
 *
 * Es obligatorio darle un nombre accesible con aria-label (o aria-labelledby):
 * el botón no tiene texto propio.
 *
 * Uso:
 *   <Interruptor
 *     activo={uso.activo}
 *     onChange={() => pedirConfirmacion(uso)}
 *     aria-label={t("mc_aria_ofrecer", "Ofrecer en: Alta de persona")}
 *   />
 *
 * Props: activo (booleano), onChange, disabled, className; el resto se pasa al
 * botón.
 */

function Interruptor({
  activo,
  onChange,
  disabled = false,
  className = "",
  ...resto
}) {
  const pista = activo
    ? "bg-jw-foco border-transparent hover:brightness-110"
    : "bg-jw-fondo-campo border-jw-texto-tenue hover:bg-jw-hover";
  const perilla = activo
    ? "ms-5 bg-jw-card"
    : "ms-0 bg-jw-texto-tenue";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!activo}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition duration-200 ease-apple focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jw-foco disabled:opacity-40 disabled:pointer-events-none ${pista} ${className}`}
      {...resto}
    >
      <span
        aria-hidden="true"
        className={`block size-5 rounded-full shadow-tarjeta transition-[margin] duration-200 ease-apple ${perilla}`}
      />
    </button>
  );
}

export default Interruptor;
