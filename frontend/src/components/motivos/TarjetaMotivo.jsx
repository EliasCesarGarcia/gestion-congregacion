/**
 * ARCHIVO: TarjetaMotivo.jsx
 * UBICACIÓN: frontend/src/components/motivos/TarjetaMotivo.jsx
 * DESCRIPCIÓN: Tarjeta de un motivo: su nombre, sus usos en columnas (FilaUso)
 * y las acciones del motivo (renombrar y agregar un uso).
 *
 * Props:
 *  - motivo: { id, nombre, usos }
 *  - filas: los usos a mostrar (ya filtrados y ordenados por la página)
 *  - ocupado: true mientras se guarda algo (desactiva los botones)
 *  - onRenombrar(motivo), onAgregarUso(motivo)
 *  - onActivo(motivo, uso), onOrden(motivo, uso)
 */

import { Pencil, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import Boton from "../ui/Boton";
import Tarjeta from "../ui/Tarjeta";
import TituloSeccion from "../ui/TituloSeccion";
import FilaUso from "./FilaUso";
import { COLUMNAS_MD, usosFaltantes } from "./usos";

function TarjetaMotivo({
  motivo,
  filas,
  ocupado,
  onRenombrar,
  onAgregarUso,
  onActivo,
  onOrden,
}) {
  const { t } = useTranslation();
  const hayFaltantes = usosFaltantes(motivo).length > 0;

  return (
    <Tarjeta className="flex flex-col gap-4">
      <TituloSeccion>{motivo.nombre}</TituloSeccion>

      {filas.length === 0 ? (
        <p className="text-sm text-jw-texto-suave">
          {t(
            "mc_sin_usos",
            "Este motivo todavía no se ofrece en ninguna lista.",
          )}
        </p>
      ) : (
        <div className="space-y-2">
          <div
            className={`hidden md:grid ${COLUMNAS_MD} gap-x-4 px-3 text-xs font-semibold text-jw-texto-suave`}
          >
            <span>{t("mc_col_uso", "Uso")}</span>
            <span>{t("mc_col_estado", "Estado")}</span>
            <span>{t("mc_orden", "Orden")}</span>
            <span>{t("mc_col_acciones", "Acciones")}</span>
          </div>
          <ul className="space-y-2">
            {filas.map((u) => (
              <FilaUso
                key={u.uso}
                uso={u}
                ocupado={ocupado}
                onActivo={() => onActivo(motivo, u)}
                onOrden={() => onOrden(motivo, u)}
              />
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Boton
          variante="suave"
          icono={Pencil}
          disabled={ocupado}
          onClick={() => onRenombrar(motivo)}
        >
          {t("mc_renombrar", "Renombrar")}
        </Boton>
        {hayFaltantes && (
          <Boton
            variante="suave"
            icono={Plus}
            disabled={ocupado}
            onClick={() => onAgregarUso(motivo)}
          >
            {t("mc_agregar_uso", "Agregar uso")}
          </Boton>
        )}
      </div>
    </Tarjeta>
  );
}

export default TarjetaMotivo;
