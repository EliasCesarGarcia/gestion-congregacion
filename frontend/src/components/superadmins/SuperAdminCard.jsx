/**
 * ARCHIVO: SuperAdminCard.jsx
 * UBICACIÓN: frontend/src/components/superadmins/SuperAdminCard.jsx
 * DESCRIPCIÓN: Tarjeta de un superadministrador en la pantalla
 * "Superadministradores". Hay tres tipos:
 *  - "holder" (titular): su permiso se define en el servidor (variable
 *    SUPERADMIN_PERSONA_IDS); no tiene fechas y no se puede quitar desde el sitio.
 *  - "current" (vigente): permiso otorgado desde el sitio, con su período
 *    abierto; un titular puede quitarlo.
 *  - "past" (historial): período ya cerrado.
 *
 * Muestra el nombre, el ID, la congregación, quién otorgó (y quitó) el
 * permiso, los detalles y, si hay período, "Desde" / "Hasta" en bloques fijos
 * con el tiempo total. El botón "Ver datos de la persona" despliega la ficha
 * completa (SuperAdminPersonData), que recién ahí se pide al servidor.
 *
 * Props: fila (ver models.SuperAdminFila), tipo ("holder" | "current" |
 * "past"), puedeQuitar (boolean) y onQuitar(fila).
 *
 * Reglas del proyecto: texto a la izquierda; "Desde" y "Hasta" siempre en el
 * mismo lugar; rótulos con dos puntos en negrita (LineaRotulada); textos con
 * t("clave", "Español"); colores jw-*; tamaños en rem; propiedades lógicas.
 */

import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, UserMinus } from "lucide-react";
import Boton from "../ui/Boton";
import Etiqueta from "../ui/Etiqueta";
import LineaRotulada from "../ui/LineaRotulada";
import Tarjeta from "../ui/Tarjeta";
import SuperAdminPersonData from "./SuperAdminPersonData";
import { fechaCorta, hoyISO, textoDuracion } from "../../lib/fechas";

const iniciales = (nombre) =>
  (nombre || "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join("")
    .toUpperCase();

function Dato({ rotulo, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-jw-texto-suave">{rotulo}</dt>
      <dd className="text-sm text-jw-text-main">{children}</dd>
    </div>
  );
}

function SuperAdminCard({ fila, tipo, puedeQuitar = false, onQuitar }) {
  const { t } = useTranslation();
  const idPanel = useId();
  const [abierto, setAbierto] = useState(false);

  const esTitular = tipo === "holder";
  const vigente = tipo !== "past";
  const tiempo = textoDuracion(
    fila.fecha_inicio,
    vigente ? hoyISO() : fila.fecha_fin,
    t,
  );

  return (
    <Tarjeta className="space-y-4">
      {/* Identidad */}
      <div className="flex items-start gap-4">
        <div
          aria-hidden="true"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-jw-border bg-jw-body text-lg font-semibold text-jw-text-main"
        >
          {iniciales(fila.nombre)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs tabular-nums text-jw-texto-suave">
            {t("per_id", "ID")} {fila.persona_id}
          </p>
          <h3 className="break-words text-lg font-semibold text-jw-text-main">
            {fila.nombre}
          </h3>
          <div className="mt-2 flex flex-wrap gap-1">
            {esTitular && (
              <Etiqueta tono="ok">{t("sa_titular", "Titular")}</Etiqueta>
            )}
            {tipo === "current" && (
              <Etiqueta tono="ok">{t("per_vigente", "Vigente")}</Etiqueta>
            )}
            {tipo === "past" && (
              <Etiqueta>{t("per_finalizado", "Finalizado")}</Etiqueta>
            )}
          </div>
        </div>
        {tipo === "current" && puedeQuitar && (
          <Boton
            variante="peligro"
            icono={UserMinus}
            className="shrink-0"
            onClick={() => onQuitar(fila)}
          >
            {t("sa_quitar", "Quitar permiso")}
          </Boton>
        )}
      </div>

      {/* Congregación y otorgamiento */}
      <div className="space-y-1 text-sm text-jw-text-main">
        <p className="break-words">
          <LineaRotulada rotulo={t("nav_congregation", "Congregación")}>
            {fila.congregacion || t("sa_sin_congregacion_corto", "Sin congregación")}
          </LineaRotulada>
        </p>
        {esTitular ? (
          <p className="break-words text-jw-texto-suave">
            {t(
              "sa_titular_nota",
              "Su permiso se define en el servidor y no se puede quitar desde el sitio.",
            )}
          </p>
        ) : (
          <>
            {fila.otorgado_por && (
              <p className="break-words">
                <LineaRotulada
                  rotulo={t("sa_otorgado_por", "Otorgado por")}
                  dosPuntos={false}
                >
                  {fila.otorgado_por}
                </LineaRotulada>
              </p>
            )}
            {fila.detalles && (
              <p className="whitespace-pre-line break-words">
                <LineaRotulada rotulo={t("per_detalles", "Detalles")}>
                  {fila.detalles}
                </LineaRotulada>
              </p>
            )}
            {tipo === "past" && fila.quitado_por && (
              <p className="break-words">
                <LineaRotulada
                  rotulo={t("per_quitado_por", "Quitado por")}
                  dosPuntos={false}
                >
                  {fila.quitado_por}
                </LineaRotulada>
              </p>
            )}
            {tipo === "past" && fila.detalles_quitar && (
              <p className="whitespace-pre-line break-words">
                <LineaRotulada
                  rotulo={t("sa_detalles_quitar", "Detalles de la baja del permiso")}
                >
                  {fila.detalles_quitar}
                </LineaRotulada>
              </p>
            )}
          </>
        )}
      </div>

      {/* Período: Desde y Hasta siempre en el mismo lugar, y el tiempo total */}
      {!esTitular && (
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Dato rotulo={t("per_h_desde", "Desde")}>
            <span dir="ltr" className="inline-block whitespace-nowrap tabular-nums">
              {fechaCorta(fila.fecha_inicio)}
            </span>
          </Dato>
          <Dato rotulo={t("per_h_hasta", "Hasta")}>
            {vigente ? (
              <span aria-hidden="true">—</span>
            ) : (
              <span dir="ltr" className="inline-block whitespace-nowrap tabular-nums">
                {fechaCorta(fila.fecha_fin)}
              </span>
            )}
          </Dato>
          <Dato rotulo={t("per_h_duracion", "Duración")}>
            {tiempo || <span aria-hidden="true">—</span>}
            {vigente && tiempo && (
              <span className="block text-xs text-jw-texto-suave">
                {t("per_hasta_hoy", "hasta hoy")}
              </span>
            )}
          </Dato>
        </dl>
      )}

      {/* Ficha completa de la persona */}
      <div>
        <Boton
          variante="suave"
          icono={ChevronDown}
          aria-expanded={abierto}
          aria-controls={idPanel}
          onClick={() => setAbierto((v) => !v)}
        >
          {abierto
            ? t("sa_ocultar_datos", "Ocultar datos de la persona")
            : t("sa_ver_datos", "Ver datos de la persona")}
        </Boton>
      </div>
      <div id={idPanel} hidden={!abierto}>
        {abierto && <SuperAdminPersonData personaId={fila.persona_id} />}
      </div>
    </Tarjeta>
  );
}

export default SuperAdminCard;
