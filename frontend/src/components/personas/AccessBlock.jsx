/**
 * ARCHIVO: AccessBlock.jsx
 * UBICACIÓN: frontend/src/components/personas/AccessBlock.jsx
 * DESCRIPCIÓN: Un bloqueo de acceso (vigente o ya levantado): tipo, motivo,
 * quién lo hizo, Desde / Hasta siempre en el mismo lugar y tiempo total.
 *
 * CAMBIOS (2026-12-17):
 *  - Tipo nuevo "espera": espera de 24 horas por intentos fallidos.
 *  - El tiempo total se muestra en horas y minutos cuando dura menos de un
 *    día (antes decía "Mismo día"); desde un día, en días, meses y años.
 */

import { useTranslation } from "react-i18next";
import { textoDuracion } from "../../lib/fechas";

// Fecha local "AAAA-MM-DD" de un instante del servidor.
const diaLocal = (v) => new Date(v).toLocaleDateString("sv-SE");

const MS_DIA = 24 * 60 * 60 * 1000;

// Duración menor a un día, en horas y minutos ("1 hora, 5 minutos").
function duracionCorta(ms, t) {
  const minutos = Math.floor(ms / 60000);
  if (minutos < 1) return t("acc_menos_minuto", "menos de 1 minuto");
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  const partes = [];
  if (h > 0) {
    partes.push(
      h === 1
        ? t("acc_una_hora", "1 hora")
        : t("acc_n_horas", { defaultValue: "{{n}} horas", n: h }),
    );
  }
  if (m > 0) {
    partes.push(
      m === 1
        ? t("acc_un_minuto", "1 minuto")
        : t("acc_n_minutos", { defaultValue: "{{n}} minutos", n: m }),
    );
  }
  return partes.join(", ");
}

function AccessBlock({ bloqueo: b }) {
  const { t, i18n } = useTranslation();
  const fechaHora = (v) =>
    v
      ? new Date(v).toLocaleString(i18n.language || "es", {
          dateStyle: "short",
          timeStyle: "short",
        })
      : "—";

  const inicio = new Date(b.bloqueado_at);
  const fin = b.desbloqueado_at ? new Date(b.desbloqueado_at) : new Date();
  const ms = fin - inicio;
  const total =
    ms < MS_DIA
      ? duracionCorta(Math.max(ms, 0), t)
      : textoDuracion(diaLocal(inicio), diaLocal(fin), t) ||
        t("acc_menos_dia", "menos de 1 día");

  const rotuloTipo =
    {
      manual: t("acc_tipo_manual", "Bloqueo manual"),
      intentos: t(
        "acc_tipo_intentos",
        "Bloqueo automático por intentos fallidos",
      ),
      espera: t(
        "acc_tipo_espera",
        "Espera de 24 horas por intentos fallidos",
      ),
    }[b.tipo] ||
    t("acc_tipo_intentos", "Bloqueo automático por intentos fallidos");

  const dato = (rotulo, valor) =>
    valor ? (
      <p className="break-words">
        <strong>{rotulo}:</strong> {valor}
      </p>
    ) : null;

  return (
    <div className="rounded-control border border-jw-borde-control p-3 space-y-2 text-sm text-start text-jw-text-main">
      <p className="font-semibold">{rotuloTipo}</p>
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
