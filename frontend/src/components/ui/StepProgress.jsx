/**
 * ARCHIVO: StepProgress.jsx
 * UBICACIÓN: frontend/src/components/ui/StepProgress.jsx
 * DESCRIPCIÓN: Barra de pasos para formularios de varios pasos. Queda pegada
 * arriba al desplazar (sticky). Reutilizable.
 *
 * Props: pasos (nombres cortos), actual (índice desde 0)
 */

import { useTranslation } from "react-i18next";

function StepProgress({ pasos, actual }) {
  const { t } = useTranslation();
  return (
    <div className="sticky top-0 z-10 bg-jw-card border-b border-jw-borde-suave px-5 py-3 text-start">
      <p className="text-sm font-semibold mb-2" aria-live="polite">
        {t("ui_paso_de", {
          defaultValue: "Paso {{n}} de {{total}}: {{nombre}}",
          n: actual + 1,
          total: pasos.length,
          nombre: pasos[actual],
        })}
      </p>
      <div className="grid grid-flow-col auto-cols-fr gap-1.5" aria-hidden="true">
        {pasos.map((p, i) => (
          <span
            key={p}
            className={`h-2 rounded-full border border-jw-borde-control ${i <= actual ? "bg-jw-foco" : "bg-jw-fondo-campo"}`}
          />
        ))}
      </div>
    </div>
  );
}

export default StepProgress;
