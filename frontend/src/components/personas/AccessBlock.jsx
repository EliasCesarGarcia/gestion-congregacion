/**
 * ARCHIVO: AccessBlock.jsx
 * UBICACIÓN: frontend/src/components/personas/AccessBlock.jsx
 * DESCRIPCIÓN: Un bloqueo de acceso (vigente o ya levantado): tipo, motivo,
 * quién lo hizo, Desde / Hasta siempre en el mismo lugar y tiempo total.
 */

import { useTranslation } from "react-i18next";
import { hoyISO, textoDuracion } from "../../lib/fechas";

// Fecha local "AAAA-MM-DD" de un instante del servidor.
const diaLocal = (v) => new Date(v).toLocaleDateString("sv-SE");

function AccessBlock({ bloqueo: b }) {
  const { t, i18n } = useTranslation();
  const fechaHora = (v) =>
    v
      ? new Date(v).toLocaleString(i18n.language || "es", {
          dateStyle: "short",
          timeStyle: "short",
        })
      : "—";
  const total =
    textoDuracion(
      diaLocal(b.bloqueado_at),
      b.desbloqueado_at ? diaLocal(b.desbloqueado_at) : hoyISO(),
      t,
    ) || t("acc_menos_dia", "menos de 1 día");

  const dato = (rotulo, valor) =>
    valor ? (
      <p className="break-words">
        <strong>{rotulo}:</strong> {valor}
      </p>
    ) : null;

  return (
    <div className="rounded-control border border-jw-borde-control p-3 space-y-2 text-sm text-start text-jw-text-main">
      <p className="font-semibold">
        {b.tipo === "manual"
          ? t("acc_tipo_manual", "Bloqueo manual")
          : t("acc_tipo_intentos", "Bloqueo automático por intentos fallidos")}
      </p>
      <dl className="grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs font-bold">{t("acc_desde", "Desde")}</dt>
          <dd>{fechaHora(b.bloqueado_at)}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold">{t("acc_hasta", "Hasta")}</dt>
          <dd>{fechaHora(b.desbloqueado_at)}</dd>
        </div>
      </dl>
      {dato(t("acc_total", "Tiempo total"), total)}
      {dato(t("acc_motivo", "Motivo"), b.motivo)}
      {dato(t("acc_detalles", "Detalles"), b.detalles)}
      {dato(t("acc_por", "Bloqueado por"), b.bloqueado_por)}
      {dato(t("acc_desbloqueado_por", "Desbloqueado por"), b.desbloqueado_por)}
      {dato(t("acc_det_desbloqueo", "Detalles del desbloqueo"), b.detalles_desbloqueo)}
    </div>
  );
}

export default AccessBlock;
