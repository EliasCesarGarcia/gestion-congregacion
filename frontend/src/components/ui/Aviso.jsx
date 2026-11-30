/**
 * ARCHIVO: Aviso.jsx
 * UBICACIÓN: frontend/src/components/ui/Aviso.jsx
 * DESCRIPCIÓN: Cuadro de aviso para una página: confirmación (ok), advertencia
 * (aviso) o error. Lleva fondo SÓLIDO (el de la tarjeta mezclado con un poco
 * del color del tono), ícono y texto del tema, así que se lee sobre la foto de
 * cualquier tema y horario. Reemplaza a las cajas translúcidas
 * (bg-green-600/10, bg-red-500/10, etc.) que quedaban sobre el fondo.
 *
 * Uso:
 *   <Aviso tono="ok">{t("car_completos", "Los tres cargos están cubiertos.")}</Aviso>
 *   <Aviso tono="error">{mensajeDelBackend}</Aviso>
 *
 * Props: tono ("ok" | "aviso" | "error", por defecto "ok"), className.
 * Los errores se anuncian con role="alert"; los demás con role="status".
 * El texto va siempre alineado al inicio.
 */

import { AlertCircle, AlertTriangle, CheckCircle2 } from "lucide-react";

const TONOS = {
  ok: {
    clase:
      "bg-[color-mix(in_srgb,var(--color-jw-card)_86%,#16a34a)] border-green-600/50",
    icono: CheckCircle2,
    claseIcono: "text-green-600",
    rol: "status",
  },
  aviso: {
    clase:
      "bg-[color-mix(in_srgb,var(--color-jw-card)_86%,#f59e0b)] border-amber-500/50",
    icono: AlertTriangle,
    claseIcono: "text-amber-500",
    rol: "status",
  },
  error: {
    clase:
      "bg-[color-mix(in_srgb,var(--color-jw-card)_86%,var(--color-jw-peligro))] border-jw-peligro/50",
    icono: AlertCircle,
    claseIcono: "text-jw-peligro",
    rol: "alert",
  },
};

function Aviso({ tono = "ok", className = "", children }) {
  const { clase, icono: Icono, claseIcono, rol } = TONOS[tono] || TONOS.ok;
  return (
    <div
      role={rol}
      className={`flex items-start gap-2 rounded-control border px-3 py-2 text-sm text-start text-jw-text-main ${clase} ${className}`}
    >
      <Icono
        className={`w-5 h-5 shrink-0 mt-px ${claseIcono}`}
        aria-hidden="true"
      />
      <div className="min-w-0 break-words">{children}</div>
    </div>
  );
}

export default Aviso;
