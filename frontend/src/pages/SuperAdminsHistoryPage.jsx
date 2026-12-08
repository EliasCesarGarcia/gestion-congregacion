/**
 * ARCHIVO: SuperAdminsHistoryPage.jsx
 * UBICACIÓN: frontend/src/pages/SuperAdminsHistoryPage.jsx
 * DESCRIPCIÓN: "Historial de superadministradores" (ruta
 * /admin/superadmins/historial, solo superadmin): los permisos de
 * superadministrador que ya terminaron, con quién los otorgó, quién los quitó,
 * las fechas "Desde" / "Hasta" y el tiempo total. Está en una pantalla aparte
 * de la lista de superadministradores para que un permiso terminado no se
 * confunda con un superadmin vigente.
 *
 * Pide GET /api/admin/superadmins (el mismo de la lista) y usa su campo
 * `historial`. Cada tarjeta abre la ficha completa de la persona; la ficha
 * vuelve a ESTA pantalla (?volver=superadmins-historial, ver lib/backOrigin.js).
 *
 * Migas y botón "Volver a Superadministradores": los dibuja MigasAdmin
 * (colocado en App.jsx), arriba y a la izquierda; acá no se repiten.
 *
 * Reglas del proyecto: texto a la izquierda (solo el encabezado va centrado);
 * textos con t("clave", "Español"); colores jw-*; tamaños en rem; propiedades
 * lógicas; avisos con Aviso (fondo sólido).
 *
 * SEGURIDAD: el chequeo de abajo solo oculta la pantalla; el backend decide.
 */

import { useContext, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { History, Loader2 } from "lucide-react";
import { AppContext } from "../context/AppContext";
import Aviso from "../components/ui/Aviso";
import EncabezadoPagina from "../components/ui/EncabezadoPagina";
import Tarjeta from "../components/ui/Tarjeta";
import TituloSeccion from "../components/ui/TituloSeccion";
import SuperAdminCard from "../components/superadmins/SuperAdminCard";
import { textoError } from "../lib/gruposApi";

function SuperAdminsHistoryPage() {
  const { t } = useTranslation();
  const { permisos } = useContext(AppContext);
  const autorizado = permisos.cargado && permisos.es_superadmin;

  const [carga, setCarga] = useState({ listo: false, datos: null, error: "" });

  useEffect(() => {
    if (!autorizado) return;
    const control = new AbortController();
    axios
      .get("/api/admin/superadmins", { signal: control.signal })
      .then(({ data }) => setCarga({ listo: true, datos: data, error: "" }))
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setCarga({
          listo: true,
          datos: null,
          error: textoError(
            err,
            t("sa_error_lista", "No se pudo cargar la lista de superadministradores."),
          ),
        });
      });
    return () => control.abort();
  }, [autorizado, t]);

  if (!permisos.cargado) return null;
  if (!permisos.es_superadmin) return <Navigate to="/" replace />;

  const historial = carga.datos?.historial || [];

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-4 text-start sm:px-6">
      <EncabezadoPagina
        icono={History}
        titulo={t(
          "nav_admin_superadmins_historial",
          "Historial de superadministradores",
        )}
        descripcion={t(
          "sa_historial_desc",
          "Permisos de superadministrador que ya terminaron.",
        )}
      />

      {!carga.listo ? (
        <div className="flex justify-center py-10" role="status">
          <Tarjeta className="w-fit">
            <Loader2 className="h-6 w-6 animate-spin text-jw-foco" />
            <span className="sr-only">{t("per_cargando", "Cargando…")}</span>
          </Tarjeta>
        </div>
      ) : carga.error ? (
        <Aviso tono="error">{carga.error}</Aviso>
      ) : (
        <section className="space-y-3" aria-labelledby="sa-h-titulo">
          <Tarjeta className="py-3">
            <TituloSeccion
              id="sa-h-titulo"
              alinear="inicio"
              contador={historial.length}
            >
              {t("sa_historial_finalizados", "Permisos finalizados")}
            </TituloSeccion>
          </Tarjeta>
          {historial.length === 0 ? (
            <Tarjeta>
              <p className="text-sm text-jw-texto-suave">
                {t("per_sin_registros", "Sin registros.")}
              </p>
            </Tarjeta>
          ) : (
            historial.map((f) => (
              <SuperAdminCard
                key={`h-${f.id}`}
                fila={f}
                tipo="past"
                origen="superadmins-historial"
              />
            ))
          )}
        </section>
      )}
    </div>
  );
}

export default SuperAdminsHistoryPage;