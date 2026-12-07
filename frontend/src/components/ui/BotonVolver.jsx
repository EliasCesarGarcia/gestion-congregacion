/**
 * ARCHIVO: BotonVolver.jsx
 * UBICACIÓN: frontend/src/components/ui/BotonVolver.jsx
 * DESCRIPCIÓN: Botón para volver a la pantalla anterior ("← Volver a Cargos de
 * la congregación"). Es un enlace (navega a `to`), pero se ve y se siente como
 * un botón: usa el MISMO estilo que los demás botones (relleno con el tinte del
 * color de acento del tema y borde del mismo color; ver lib/buttonStyles.js),
 * así se distingue de las tarjetas y los datos en cualquier tema y horario. La
 * flecha se corre un poco al pasar el puntero y se espeja en idiomas de derecha
 * a izquierda.
 *
 * Va siempre alineado al inicio (a la izquierda; a la derecha en idiomas de
 * derecha a izquierda), ocupa solo el ancho de su texto y no queda centrado
 * aunque su contenedor centre el texto.
 *
 * Uso:
 *   <BotonVolver to="/admin/cargos" destino={t("car_titulo", "Cargos de la congregación")} />
 *
 * Props: to (ruta), destino (nombre de la pantalla a la que vuelve), className.
 * Texto: t("ui_volver_a", "Volver a {{destino}}").
 * Al volver, la pantalla de destino recupera el lugar donde estaba (ver
 * hooks/useRestaurarPosicion.js).
 */

import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import { CLASE_BASE, COLOR_TINTE } from "../../lib/buttonStyles";

function BotonVolver({ to, destino, className = "" }) {
  const { t } = useTranslation();
  return (
    <Link
      to={to}
      state={{ restaurarScroll: true }}
      className={`group flex w-fit max-w-full ${CLASE_BASE} ${COLOR_TINTE} ${className}`}
    >
      <ArrowLeft
        className="w-4 h-4 shrink-0 transition-transform duration-200 ease-apple group-hover:-translate-x-0.5 rtl:rotate-180 rtl:group-hover:translate-x-0.5"
        aria-hidden="true"
      />
      {t("ui_volver_a", {
        defaultValue: "Volver a {{destino}}",
        destino,
      })}
    </Link>
  );
}

export default BotonVolver;
