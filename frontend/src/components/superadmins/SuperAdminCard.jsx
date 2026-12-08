/**
 * ARCHIVO: SuperAdminCard.jsx
 * UBICACIÓN: frontend/src/components/superadmins/SuperAdminCard.jsx
 * DESCRIPCIÓN: Tarjeta de un superadministrador en la pantalla
 * "Superadministradores" y en su Historial. Tres tipos:
 *  - "holder" (titular): su permiso se define en el servidor (variable
 *    SUPERADMIN_PERSONA_IDS); no tiene fechas y no se puede quitar desde el sitio.
 *  - "current" (vigente): permiso otorgado desde el sitio, con su período abierto.
 *  - "past" (historial): período ya cerrado.
 *
 * DISEÑO (en PC): una franja de color al inicio dice el tipo de un vistazo
 * (verde = titular, color del tema = vigente, gris = historial; además cada
 * tarjeta lleva su etiqueta, para no depender solo del color). A la izquierda
 * van la foto, el nombre, el ID y la congregación; a la derecha, tres mosaicos
 * con "Desde", "Hasta" y el tiempo total (en el celular pasan debajo). Abajo,
 * las acciones (copiar el ID, ver la ficha de Personas y quitar el permiso),
 * todas del mismo tamaño y en UNA SOLA FILA con el texto en UNA SOLA LÍNEA,
 * también en el celular (GrupoBotones; en el celular el ícono se oculta y
 * "Quitar permiso" pasa a "Quitar", ver Boton.jsx).
 *
 * "Ver datos de la persona" es un acordeón con fondo propio (un tinte del
 * color del tema) y una barra de color al inicio, para que se note que es la
 * parte que se despliega y no la tarjeta de la persona. La ficha se pide al
 * servidor recién al abrirlo.
 *
 * Props: fila (ver models.SuperAdminFila), tipo ("holder" | "current" |
 * "past"), puedeQuitar (boolean), onQuitar(fila) y origen (pantalla desde la
 * que se abre la ficha: "superadmins" por defecto o "superadmins-historial";
 * es el valor de ?volver=, ver lib/backOrigin.js).
 *
 * Reglas del proyecto: texto a la izquierda; "Desde" y "Hasta" siempre en el
 * mismo lugar; rótulos con dos puntos en negrita (LineaRotulada); textos con
 * t("clave", "Español"); colores jw-*; tamaños en rem; propiedades lógicas.
 */

import { useEffect, useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, Copy, ExternalLink, UserMinus } from "lucide-react";
import Boton from "../ui/Boton";
import GrupoBotones from "../ui/GrupoBotones";
import Etiqueta from "../ui/Etiqueta";
import LineaRotulada from "../ui/LineaRotulada";
import Tarjeta from "../ui/Tarjeta";
import PersonAvatar from "./PersonAvatar";
import SuperAdminPersonData from "./SuperAdminPersonData";
import { fechaCorta, hoyISO, textoDuracion } from "../../lib/fechas";

// Franja de color al inicio de la tarjeta, según el tipo.
const FRANJA = {
  holder: "bg-green-600",
  current: "bg-jw-foco",
  past: "bg-jw-texto-tenue",
};

// Un mosaico "rótulo arriba, valor abajo".
function Mosaico({ rotulo, children }) {
  return (
    <div className="min-w-0 rounded-control border border-jw-borde-suave bg-jw-fondo-campo px-3 py-2">
      <dt className="text-xs text-jw-texto-suave">{rotulo}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium text-jw-text-main">
        {children}
      </dd>
    </div>
  );
}

function Fecha({ valor }) {
  return (
    <span dir="ltr" className="inline-block whitespace-nowrap tabular-nums">
      {fechaCorta(valor)}
    </span>
  );
}

function SuperAdminCard({
  fila,
  tipo,
  puedeQuitar = false,
  onQuitar,
  origen = "superadmins",
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const idPanel = useId();
  const [abierto, setAbierto] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const esTitular = tipo === "holder";
  const vigente = tipo !== "past";
  const tiempo = textoDuracion(
    fila.fecha_inicio,
    vigente ? hoyISO() : fila.fecha_fin,
    t,
  );

  // El aviso "Copiado" dura dos segundos.
  useEffect(() => {
    if (!copiado) return;
    const espera = setTimeout(() => setCopiado(false), 2000);
    return () => clearTimeout(espera);
  }, [copiado]);

  const copiarId = async () => {
    try {
      await navigator.clipboard.writeText(String(fila.persona_id));
      setCopiado(true);
    } catch {
      /* sin permiso para el portapapeles: no se hace nada */
    }
  };

  return (
    <Tarjeta className="relative space-y-4 overflow-hidden ps-8">
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 start-0 w-2 ${FRANJA[tipo] || FRANJA.past}`}
      />

      {/* Identidad y período */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <PersonAvatar
            key={fila.foto_url}
            nombre={fila.nombre}
            fotoUrl={fila.foto_url}
            className="h-16 w-16 text-lg"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {esTitular && (
                <Etiqueta tono="ok">{t("sa_titular", "Titular")}</Etiqueta>
              )}
              {tipo === "current" && (
                <Etiqueta tono="ok">{t("per_vigente", "Vigente")}</Etiqueta>
              )}
              {tipo === "past" && (
                <Etiqueta>{t("per_finalizado", "Finalizado")}</Etiqueta>
              )}
              <span className="text-xs tabular-nums text-jw-texto-suave">
                {t("per_id", "ID")} {fila.persona_id}
              </span>
            </div>
            <h3 className="mt-1 break-words text-xl font-semibold leading-tight text-jw-text-main">
              {fila.nombre}
            </h3>
            <p className="mt-1 break-words text-sm text-jw-text-main">
              <LineaRotulada rotulo={t("nav_congregation", "Congregación")}>
                {fila.congregacion ||
                  t("sa_sin_congregacion_corto", "Sin congregación")}
              </LineaRotulada>
            </p>
          </div>
        </div>

        <dl className="grid shrink-0 grid-cols-1 gap-2 sm:grid-cols-3 lg:w-[23rem]">
          {esTitular ? (
            <div className="sm:col-span-3">
              <Mosaico rotulo={t("sa_permiso", "Permiso")}>
                {t("sa_permiso_servidor", "Definido en el servidor")}
              </Mosaico>
            </div>
          ) : (
            <>
              <Mosaico rotulo={t("per_h_desde", "Desde")}>
                <Fecha valor={fila.fecha_inicio} />
              </Mosaico>
              <Mosaico rotulo={t("per_h_hasta", "Hasta")}>
                {vigente ? (
                  <span aria-hidden="true">—</span>
                ) : (
                  <Fecha valor={fila.fecha_fin} />
                )}
              </Mosaico>
              <Mosaico rotulo={t("per_h_duracion", "Duración")}>
                {tiempo || <span aria-hidden="true">—</span>}
                {vigente && tiempo && (
                  <span className="block text-xs font-normal text-jw-texto-suave">
                    {t("per_hasta_hoy", "hasta hoy")}
                  </span>
                )}
              </Mosaico>
            </>
          )}
        </dl>
      </div>

      {/* Otorgamiento y detalles */}
      {!esTitular &&
        (fila.otorgado_por ||
          fila.detalles ||
          fila.quitado_por ||
          fila.detalles_quitar) && (
          <div className="space-y-1 text-sm text-jw-text-main">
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
                  rotulo={t(
                    "sa_detalles_quitar",
                    "Detalles de la baja del permiso",
                  )}
                >
                  {fila.detalles_quitar}
                </LineaRotulada>
              </p>
            )}
          </div>
        )}

      {/* Acciones: mismo tamaño, una fila y el texto en una sola línea */}
      <GrupoBotones className="sm:max-w-xl">
        <Boton
          variante="suave"
          icono={copiado ? Check : Copy}
          compacto
          onClick={copiarId}
          aria-live="polite"
        >
          {copiado
            ? t("sa_copiado", "ID copiado")
            : t("sa_copiar_id", "Copiar ID")}
        </Boton>
        <Boton
          variante="suave"
          icono={ExternalLink}
          compacto
          onClick={() =>
            // ?volver=<origen>: la ficha vuelve a esta pantalla (lib/backOrigin.js)
            navigate(`/personas/${fila.persona_id}?volver=${origen}`)
          }
        >
          {t("sa_ver_ficha", "Ver ficha")}
        </Boton>
        {tipo === "current" && puedeQuitar && (
          <Boton
            variante="peligro"
            icono={UserMinus}
            corto={t("sa_quitar_corto", "Quitar")}
            onClick={() => onQuitar(fila)}
          >
            {t("sa_quitar", "Quitar permiso")}
          </Boton>
        )}
      </GrupoBotones>

      {/* Acordeón con fondo propio: se nota que es lo que se despliega */}
      <div className="overflow-hidden rounded-control border border-jw-borde-control border-s-4 border-s-jw-foco bg-[color-mix(in_srgb,var(--color-jw-card)_90%,var(--color-jw-accent))]">
        <button
          type="button"
          aria-expanded={abierto}
          aria-controls={idPanel}
          onClick={() => setAbierto((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start text-sm font-semibold text-jw-text-main transition-colors hover:bg-jw-hover active:bg-jw-presionado focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-jw-foco"
        >
          <span>
            {abierto
              ? t("sa_ocultar_datos", "Ocultar datos de la persona")
              : t("sa_ver_datos", "Ver datos de la persona")}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-5 w-5 shrink-0 transition-transform duration-200 ease-apple ${
              abierto ? "rotate-180" : ""
            }`}
          />
        </button>
        <div id={idPanel} hidden={!abierto}>
          {abierto && <SuperAdminPersonData personaId={fila.persona_id} />}
        </div>
      </div>
    </Tarjeta>
  );
}

export default SuperAdminCard;