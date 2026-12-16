/**
 * ARCHIVO: AccessHistoryPage.jsx
 * UBICACIÓN: frontend/src/pages/AccessHistoryPage.jsx
 * DESCRIPCIÓN: Bloqueos ya levantados de una persona. Ruta:
 * /personas/:id/acceso. El botón "Volver a Ficha" lo dibuja MigasAdmin.
 */

import { useContext, useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { Loader2 } from "lucide-react";
import { AppContext } from "../context/AppContext";
import TituloSeccion from "../components/ui/TituloSeccion";
import Tarjeta from "../components/ui/Tarjeta";
import Aviso from "../components/ui/Aviso";
import AccessBlock from "../components/personas/AccessBlock";
import { textoError } from "../lib/gruposApi";

function AccessHistoryPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { permisos } = useContext(AppContext);
  const autorizado =
    permisos.cargado && (permisos.es_superadmin || permisos.es_encargado_general);
  const [datos, setDatos] = useState({ id: "", lista: [], nombre: "", error: "" });

  useEffect(() => {
    if (!autorizado) return;
    const control = new AbortController();
    const opciones = { params: { id }, signal: control.signal };
    Promise.all([
      axios.get("/api/personas/acceso", opciones),
      axios.get("/api/personas/ficha", opciones),
    ])
      .then(([a, f]) =>
        setDatos({
          id,
          lista: a.data.historial || [],
          nombre: `${f.data.apellido} ${f.data.nombre}`,
          error: "",
        }),
      )
      .catch((err) => {
        if (!axios.isCancel(err)) {
          setDatos({ id, lista: [], nombre: "", error: textoError(err, "error") });
        }
      });
    return () => control.abort();
  }, [autorizado, id]);

  if (permisos.cargado && !autorizado) return <Navigate to="/" replace />;
  if (!permisos.cargado || datos.id !== id) {
    return (
      <div className="flex justify-center py-16" role="status">
        <Loader2 className="w-6 h-6 animate-spin text-jw-accent" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-6 text-start">
      <Tarjeta className="space-y-4">
        <TituloSeccion alinear="inicio" contador={datos.lista.length}>
          {t("acc_historial", "Historial de bloqueos")}
        </TituloSeccion>
        {datos.error ? (
          <Aviso tono="error">
            {datos.error === "error" ? t("acc_err_estado", "No se pudo consultar el acceso.") : datos.error}
          </Aviso>
        ) : (
          <>
            <p className="text-sm font-semibold break-words">{datos.nombre}</p>
            {datos.lista.length === 0 && (
              <p className="text-sm">{t("acc_sin_historial", "No hay bloqueos anteriores.")}</p>
            )}
            {datos.lista.map((b) => (
              <AccessBlock key={`${b.tipo}-${b.bloqueado_at}`} bloqueo={b} />
            ))}
          </>
        )}
      </Tarjeta>
    </div>
  );
}

export default AccessHistoryPage;
