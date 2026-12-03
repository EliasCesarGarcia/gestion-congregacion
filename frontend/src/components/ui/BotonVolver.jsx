/**
 * ARCHIVO: BotonVolver.jsx
 * UBICACIÓN: frontend/src/components/ui/BotonVolver.jsx
 * DESCRIPCIÓN: Botón para volver a la pantalla anterior ("← Volver a Cargos de
 * la congregación"). Es un enlace (navega a `to`), pero se ve y se siente como
 * un botón: fondo de tarjeta, borde visible en cualquier tema y horario, sombra,
 * hover con tinte del tema y la flecha que se corre un poco. Solo usa variables
 * de tema (jw-*). La flecha se espeja en idiomas de derecha a izquierda.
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

function BotonVolver({ to, destino, className = "" }) {
  const { t } = useTranslation();
  return (
    <Link
      to={to}
      state={{ restaurarScroll: true }}
      className={`group inline-flex items-center justify-center gap-2 rounded-control border border-jw-borde-control bg-jw-card px-4 py-2 min-h-10 text-sm font-medium text-jw-text-main shadow-tarjeta transition duration-200 ease-apple hover:border-jw-foco/70 hover:bg-jw-hover hover:shadow-flotante active:scale-[0.98] active:bg-jw-presionado focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jw-foco ${className}`}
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
