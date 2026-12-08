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
 * ALINEACIÓN: va SIEMPRE al inicio (a la izquierda; a la derecha en idiomas de
 * derecha a izquierda) y ocupa solo el ancho de su texto, aunque el contenedor
 * de la página centre el texto (#root tiene text-align: center). Por eso el
 * enlace va dentro de su propio contenedor con text-start, y el enlace es
 * inline-flex (antes mezclaba "flex" con el "inline-flex" de CLASE_BASE, y el
 * texto centrado del contenedor lo movía al medio).
 *
 * Uso:
 *   <BotonVolver to="/admin/cargos" destino={t("car_titulo", "Cargos de la congregación")} />
 *
 * Props: to (ruta), destino (nombre de la pantalla a la que vuelve), className
 * (se aplica al contenedor, por ejemplo para un margen).
 * Texto: t("ui_volver_a", "Volver a {{destino}}"). Es el único botón que puede
 * partir su texto en dos renglones (el destino puede ser largo).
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
    <div className={`text-start ${className}`}>
      <Link
        to={to}
        state={{ restaurarScroll: true }}
        className={`group max-w-full ${CLASE_BASE} ${COLOR_TINTE}`}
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
    </div>
  );
}

export default BotonVolver;