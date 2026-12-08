/**
 * ARCHIVO: Boton.jsx
 * UBICACIÓN: frontend/src/components/ui/Boton.jsx
 * DESCRIPCIÓN: Botón compartido. Variantes: primario, suave, peligro y éxito.
 * Solo usa variables de tema (jw-*), así que sigue los temas y horarios.
 * Las clases de estilo están en lib/buttonStyles.js (un solo lugar para todos
 * los botones del sitio).
 *
 * COLOR (para que se note que es un botón): "suave" lleva un relleno con el
 * tinte del color de acento del tema y un borde del mismo color; "primario",
 * el color del tema pleno; "peligro", un tinte del rojo del tema; "exito", un
 * tinte verde (dar de alta, reactivar). Las tarjetas y los campos no llevan
 * ese tinte.
 *
 * TEXTO EN UNA SOLA LÍNEA: el texto nunca baja de renglón. Si el texto largo
 * no entra en el celular (varios botones en una fila), se pasa `corto`: un
 * texto más corto que se ve SOLO en el celular (el texto completo queda para
 * los lectores de pantalla). Con `corto` el ícono también se oculta en el
 * celular (`compacto`); se puede pedir `compacto` solo, para ocultar el ícono
 * sin cambiar el texto.
 *   <Boton variante="peligro" corto="Quitar">Quitar permiso</Boton>
 *
 * VARIOS BOTONES JUNTOS: ponerlos dentro de <GrupoBotones>: todos del mismo
 * tamaño y en una sola fila, también en el celular.
 *
 * HOVER y presionado: el relleno se intensifica con el acento del tema; el
 * primario se ilumina y suma un halo. Foco visible con el color de foco.
 *
 * Botón de filtro / interruptor: pasarle aria-pressed={true|false}. Cuando es
 * true se rellena con el color del tema (jw-navy) y el texto claro, y los
 * lectores de pantalla lo anuncian como "activado".
 *   <Boton variante="suave" aria-pressed={filtro === "todos"}>Todos</Boton>
 */

import { CLASE_BASE, NO_PARTIR, VARIANTES } from "../../lib/buttonStyles";

function Boton({
  variante = "primario",
  icono: Icono,
  corto,
  compacto = Boolean(corto),
  type = "button",
  className = "",
  children,
  ...resto
}) {
  return (
    <button
      type={type}
      className={`${CLASE_BASE} ${NO_PARTIR} ${VARIANTES[variante] || VARIANTES.primario} ${className}`}
      {...resto}
    >
      {Icono && (
        <Icono
          className={`w-4 h-4 shrink-0 ${compacto ? "max-sm:hidden" : ""}`}
          aria-hidden="true"
        />
      )}
      {corto ? (
        <>
          <span aria-hidden="true" className="sm:hidden">
            {corto}
          </span>
          <span className="max-sm:sr-only">{children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export default Boton;