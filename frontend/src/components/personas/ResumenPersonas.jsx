/**
 * ARCHIVO: ResumenPersonas.jsx
 * UBICACIÓN: frontend/src/components/personas/ResumenPersonas.jsx
 * DESCRIPCIÓN: Números de la congregación (en alta, activos, inactivos, de
 * baja) y cuántas personas hay por situación. Cada número es un atajo: al
 * tocarlo se aplica ese filtro a la lista.
 *
 * DISEÑO (P4): todos los botones llevan fondo SÓLIDO (antes eran transparentes
 * y sobre la foto del tema no se leían). Estados al estilo Apple / Material:
 *  - hover: el botón se tiñe con el acento del tema, se eleva un poco y marca
 *    el borde (tokens jw-hover y jw-foco);
 *  - presionado: un tono más fuerte y un leve achique;
 *  - elegido (aria-pressed): los mosaicos usan el fondo de selección con un
 *    anillo de color; los botones por situación se rellenan con el color del
 *    tema y el contador queda a la derecha.
 * Sin opacity-*: los textos secundarios usan jw-texto-suave.
 */

import { useTranslation } from "react-i18next";
import Aviso from "../ui/Aviso";
import Etiqueta from "../ui/Etiqueta";

const FOCO =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jw-foco";

function Mosaico({ etiqueta, valor, activo, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={`text-start rounded-tarjeta border p-4 shadow-tarjeta transition duration-200 ease-apple hover:-translate-y-0.5 hover:shadow-flotante active:translate-y-0 active:scale-[0.98] ${FOCO} ${
        activo
          ? "bg-jw-seleccion border-jw-foco ring-2 ring-jw-foco/50"
          : "bg-jw-card border-jw-borde-suave hover:bg-jw-hover hover:border-jw-foco/60 active:bg-jw-presionado"
      }`}
    >
      <span className="block text-2xl font-semibold text-jw-text-main tabular-nums">
        {valor}
      </span>
      <span
        className={`block text-xs mt-1 ${activo ? "font-semibold text-jw-text-main" : "text-jw-texto-suave"}`}
      >
        {etiqueta}
      </span>
    </button>
  );
}

function ResumenPersonas({ conteos, error, filtros, onFiltro }) {
  const { t } = useTranslation();

  if (error) {
    return (
      <Aviso tono="error">
        {t("per_error_conteos", "No se pudieron cargar los números.")}
      </Aviso>
    );
  }

  if (!conteos) {
    return (
      <div
        className="grid grid-cols-2 md:grid-cols-4 gap-3 animate-pulse"
        role="status"
        aria-label={t("per_cargando", "Cargando…")}
      >
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-20 rounded-tarjeta bg-jw-card border border-jw-borde-suave"
          />
        ))}
      </div>
    );
  }

  const enAlta = filtros.estado === "ALTA";
  const situaciones = (conteos.situaciones || [])
    .filter((s) => s.total > 0)
    .sort((a, b) => a.campo - b.campo);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Mosaico
          etiqueta={t("per_en_alta", "En alta")}
          valor={conteos.alta}
          activo={enAlta && filtros.condicion === ""}
          onClick={() => onFiltro({ estado: "ALTA", condicion: "" })}
        />
        <Mosaico
          etiqueta={t("per_activos", "Activos")}
          valor={conteos.activos}
          activo={enAlta && filtros.condicion === "A"}
          onClick={() => onFiltro({ estado: "ALTA", condicion: "A" })}
        />
        <Mosaico
          etiqueta={t("per_inactivos", "Inactivos")}
          valor={conteos.inactivos}
          activo={enAlta && filtros.condicion === "I"}
          onClick={() => onFiltro({ estado: "ALTA", condicion: "I" })}
        />
        <Mosaico
          etiqueta={t("per_de_baja", "De baja")}
          valor={conteos.bajas}
          activo={filtros.estado === "BAJA"}
          onClick={() => onFiltro({ estado: "BAJA", condicion: "" })}
        />
      </div>

      {conteos.sin_condicion > 0 && (
        <Etiqueta>
          {t("per_sin_condicion", "Sin condición cargada")}:{" "}
          {conteos.sin_condicion}
        </Etiqueta>
      )}

      {situaciones.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {situaciones.map((s) => {
            const clave = `situacion_${s.campo}`;
            const activo = filtros[clave] === s.valor;
            return (
              <button
                key={`${s.campo}-${s.valor}`}
                type="button"
                aria-pressed={activo}
                onClick={() =>
                  activo
                    ? onFiltro({ [clave]: "" })
                    : onFiltro({ estado: "ALTA", [clave]: s.valor })
                }
                className={`inline-flex items-center gap-2 text-xs font-medium border rounded-full ps-3 pe-1.5 py-1.5 transition duration-200 ease-apple active:scale-[0.97] ${FOCO} ${
                  activo
                    ? "bg-jw-navy text-jw-text-light border-transparent shadow-tarjeta hover:brightness-110"
                    : "bg-jw-card text-jw-text-main border-jw-border hover:bg-jw-hover hover:border-jw-foco/60 hover:-translate-y-px hover:shadow-tarjeta active:bg-jw-presionado"
                }`}
              >
                {s.valor}
                <span
                  className={`min-w-6 rounded-full px-1.5 py-0.5 text-center tabular-nums ${
                    activo
                      ? "bg-jw-text-light/25"
                      : "bg-jw-fondo-campo text-jw-texto-suave"
                  }`}
                >
                  {s.total}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ResumenPersonas;
