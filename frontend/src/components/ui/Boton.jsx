/**
 * ARCHIVO: Boton.jsx
 * UBICACIÓN: frontend/src/components/ui/Boton.jsx
 * DESCRIPCIÓN: Botón compartido. Variantes: primario, suave y peligro.
 * Solo usa variables de tema (jw-*), así que sigue los temas y horarios.
 * Las clases de estilo están en lib/buttonStyles.js (un solo lugar para todos
 * los botones del sitio).
 *
 * COLOR (para que se note que es un botón): "suave" lleva un relleno con el
 * tinte del color de acento del tema y un borde del mismo color; "primario",
 * el color del tema pleno; "peligro", un tinte del rojo del tema. Ver
 * lib/buttonStyles.js. Las tarjetas y los campos no llevan ese tinte.
 *
 * VARIOS BOTONES JUNTOS: ponerlos dentro de <GrupoBotones>: todos del mismo
 * tamaño y en una sola fila, también en el celular (el texto baja de renglón
 * dentro del botón si hace falta; nunca queda un botón debajo de otro).
 *
 * HOVER y presionado: el relleno se intensifica con el acento del tema; el
 * primario se ilumina y suma un halo. Foco visible con el color de foco.
 *
 * Botón de filtro / interruptor: pasarle aria-pressed={true|false}. Cuando es
 * true se rellena con el color del tema (jw-navy) y el texto claro, y los
 * lectores de pantalla lo anuncian como "activado".
 *   <Boton variante="suave" aria-pressed={filtro === "todos"}>Todos</Boton>
 */

import { CLASE_BASE, VARIANTES } from "../../lib/buttonStyles";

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
      className={`${CLASE_BASE} ${VARIANTES[variante] || VARIANTES.primario} ${className}`}
      {...resto}
    >
      {Icono && <Icono className="w-4 h-4 shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

export default Boton;
