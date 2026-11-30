/**
 * ARCHIVO: FilaUso.jsx
 * UBICACIÓN: frontend/src/components/motivos/FilaUso.jsx
 * DESCRIPCIÓN: Una fila de uso de un motivo: Uso | Estado | Orden | Acciones.
 *
 * El estado se cambia con un Interruptor. El interruptor NO cambia solo: al
 * tocarlo se llama a `onActivo`, la página abre la ventana de confirmación y
 * recién al aceptar se guarda y el interruptor cambia (así no se desactiva un
 * uso por un toque sin querer).
 *
 * En celular las columnas pasan a ir una debajo de otra, con su rótulo en
 * negrita (LineaRotulada). Todo el texto va a la izquierda.
 */

import { ArrowUpDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import Boton from "../ui/Boton";
import Interruptor from "../ui/Interruptor";
import LineaRotulada from "../ui/LineaRotulada";
import { COLUMNAS_MD, USOS } from "./usos";

function FilaUso({ uso, ocupado, onActivo, onOrden }) {
  const { t } = useTranslation();
  const def = USOS.find((u) => u.id === uso.uso);
  const nombreUso = def ? t(def.clave, def.texto) : uso.uso;
  const esCargo = !!def?.cargo;
  const textoOrden = esCargo ? "—" : String(uso.orden);
  const textoEstado = uso.activo
    ? t("mc_estado_activo", "Activo")
    : t("mc_estado_inactivo", "Inactivo");

  return (
    <li
      className={`grid grid-cols-1 ${COLUMNAS_MD} gap-x-4 gap-y-2 items-center rounded-control border border-jw-borde-suave bg-jw-fondo-campo px-3 py-2`}
    >
      <p className="text-sm font-medium text-jw-text-main break-words">
        {nombreUso}
      </p>

      <div className="flex items-center gap-2">
        <Interruptor
          activo={uso.activo}
          disabled={ocupado}
          onChange={onActivo}
          aria-label={t("mc_aria_ofrecer", {
            defaultValue: "Ofrecer en: {{uso}}",
            uso: nombreUso,
          })}
        />
        <p className="text-sm text-jw-text-main">
          <span className="md:hidden">
            <LineaRotulada rotulo={t("mc_col_estado", "Estado")}>
              {textoEstado}
            </LineaRotulada>
          </span>
          <span className="hidden md:inline">{textoEstado}</span>
        </p>
      </div>

      <p className="text-sm text-jw-text-main">
        <span className="md:hidden">
          <LineaRotulada rotulo={t("mc_orden", "Orden")}>
            {textoOrden}
          </LineaRotulada>
        </span>
        <span className="hidden md:inline tabular-nums">{textoOrden}</span>
      </p>

      <div className="flex flex-wrap gap-2 empty:hidden">
        {!esCargo && (
          <Boton
            variante="suave"
            icono={ArrowUpDown}
            disabled={ocupado}
            onClick={onOrden}
          >
            {t("mc_orden", "Orden")}
          </Boton>
        )}
      </div>
    </li>
  );
}

export default FilaUso;
