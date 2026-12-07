/**
 * ARCHIVO: GrupoBotones.jsx
 * UBICACIÓN: frontend/src/components/ui/GrupoBotones.jsx
 * DESCRIPCIÓN: Fila de botones del MISMO TAMAÑO y siempre en UNA SOLA FILA,
 * también en el celular (nunca queda un botón debajo de otro). Las columnas
 * son iguales entre sí; si un texto no entra, baja de renglón dentro de su
 * botón. REGLA DEL PROYECTO: dos o más botones juntos (en una tarjeta, una
 * ventana o el pie de un formulario) van dentro de este componente.
 *
 * Alineación (prop `alinear`):
 *  - "inicio" (por defecto): en el celular ocupa todo el ancho; en PC solo lo
 *    que miden los botones, pegado al inicio (a la izquierda).
 *  - "fin": igual, pero en PC va al final (a la derecha). Para el pie de las
 *    ventanas y los formularios (Cancelar / Aceptar).
 *  - "completo": ocupa todo el ancho siempre.
 *
 * Uso:
 *   <GrupoBotones alinear="fin">
 *     <Boton variante="suave" onClick={cancelar}>Cancelar</Boton>
 *     <Boton type="submit">Guardar</Boton>
 *   </GrupoBotones>
 *
 * Props: alinear, className, children (los botones).
 */

function GrupoBotones({ alinear = "inicio", className = "", children, ...resto }) {
  const ancho = alinear === "completo" ? "" : "sm:w-fit";
  const lado = alinear === "fin" ? "sm:ms-auto" : "";
  return (
    <div
      role="group"
      className={`grid grid-flow-col auto-cols-fr gap-2 ${ancho} ${lado} ${className}`}
      {...resto}
    >
      {children}
    </div>
  );
}

export default GrupoBotones;
