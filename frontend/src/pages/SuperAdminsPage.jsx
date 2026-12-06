/**
 * ARCHIVO: SuperAdminsPage.jsx
 * UBICACIÓN: frontend/src/pages/SuperAdminsPage.jsx
 * DESCRIPCIÓN: "Superadministradores" (ruta /admin/superadmins, solo
 * superadmin). Lista quiénes tienen acceso total al sitio:
 *  - Titulares: definidos en el servidor (SUPERADMIN_PERSONA_IDS); no se
 *    pueden quitar desde acá.
 *  - Vigentes: permisos otorgados desde el sitio, con "Desde" / "Hasta" y el
 *    tiempo total.
 *  - Historial: permisos que ya terminaron, con quién los otorgó y quién los
 *    quitó.
 * Cada tarjeta abre la ficha completa de la persona (datos, congregación y
 * altas y bajas con motivos).
 *
 * Solo un titular ve los botones para agregar y quitar (el servidor también
 * lo exige); los demás superadmins pueden mirar.
 *
 * Backend: GET /api/admin/superadmins -> { titulares, vigentes, historial,
 * puede_gestionar }; POST /api/admin/superadmins/agregar y /quitar.
 *
 * Arriba lleva tres contadores (titulares, vigentes e historial).
 *
 * Migas y botón "Volver a Administración del sitio": los dibuja MigasAdmin
 * (colocado en App.jsx); acá no se repiten.
 *
 * Reglas del proyecto: texto a la izquierda (solo el encabezado y los títulos
 * de sección van centrados); textos con t("clave", "Español"); colores jw-*;
 * tamaños en rem; propiedades lógicas; avisos con Aviso (fondo sólido).
 *
 * SEGURIDAD: el chequeo de abajo solo oculta la pantalla; el backend decide.
 */

import { useContext, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { Loader2, ShieldCheck, ShieldPlus } from "lucide-react";
import { AppContext } from "../context/AppContext";
import Aviso from "../components/ui/Aviso";
import Boton from "../components/ui/Boton";
import Confirmacion from "../components/ui/Confirmacion";
import EncabezadoPagina from "../components/ui/EncabezadoPagina";
import Tarjeta from "../components/ui/Tarjeta";
import TituloSeccion from "../components/ui/TituloSeccion";
import { CampoArea } from "../components/ui/Campo";
import AddSuperAdminPanel from "../components/superadmins/AddSuperAdminPanel";
import SuperAdminCard from "../components/superadmins/SuperAdminCard";
import { textoError } from "../lib/gruposApi";

const MAX_DETALLES = 600;
const QUITAR_CERRADO = {
  fila: null,
  detalles: "",
  error: "",
  errorCampo: "",
  enviando: false,
};

// Contador de la parte de arriba: número grande y rótulo.
function Contador({ valor, rotulo }) {
  return (
    <div className="rounded-tarjeta border border-jw-borde-suave bg-jw-card p-4 text-start shadow-tarjeta">
      <span className="block text-2xl font-semibold tabular-nums text-jw-text-main">
        {valor}
      </span>
      <span className="mt-1 block text-xs text-jw-texto-suave">{rotulo}</span>
    </div>
  );
}

function SuperAdminsPage() {
  const { t } = useTranslation();
  const { permisos } = useContext(AppContext);
  const autorizado = permisos.cargado && permisos.es_superadmin;

  // `clave` dice a qué recarga pertenecen los datos (si no coincide, carga).
  const [recarga, setRecarga] = useState(0);
  const [carga, setCarga] = useState({ clave: -1, datos: null, error: "" });
  const [agregando, setAgregando] = useState(false);
  const [quitar, setQuitar] = useState(QUITAR_CERRADO);
  const [aviso, setAviso] = useState("");
  const cargando = carga.clave !== recarga;

  useEffect(() => {
    if (!autorizado) return;
    const control = new AbortController();
    axios
      .get("/api/admin/superadmins", { signal: control.signal })
      .then(({ data }) => setCarga({ clave: recarga, datos: data, error: "" }))
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setCarga({
          clave: recarga,
          datos: null,
          error: textoError(
            err,
            t("sa_error_lista", "No se pudo cargar la lista de superadministradores."),
          ),
        });
      });
    return () => control.abort();
  }, [autorizado, recarga, t]);

  if (!permisos.cargado) return null;
  if (!permisos.es_superadmin) return <Navigate to="/" replace />;

  const datos = carga.datos;
  const puedeGestionar = !!datos?.puede_gestionar;

  // --- Agregar ---
  const alAgregar = (texto) => {
    setAgregando(false);
    setAviso(texto);
    setRecarga((n) => n + 1);
  };

  // --- Quitar ---
  const pedirQuitar = (fila) => setQuitar({ ...QUITAR_CERRADO, fila });

  const confirmarQuitar = async () => {
    if (quitar.detalles.length > MAX_DETALLES) {
      setQuitar((q) => ({
        ...q,
        errorCampo: t("sa_err_detalles", "Máximo 600 caracteres."),
      }));
      return;
    }
    setQuitar((q) => ({ ...q, enviando: true, error: "", errorCampo: "" }));
    try {
      await axios.post("/api/admin/superadmins/quitar", {
        persona_id: quitar.fila.persona_id,
        detalles: quitar.detalles.trim(),
      });
      setAviso(
        t("sa_quitado_ok", {
          defaultValue: "Se quitó el permiso a {{nombre}}.",
          nombre: quitar.fila.nombre,
        }),
      );
      setQuitar(QUITAR_CERRADO);
      setRecarga((n) => n + 1);
    } catch (err) {
      setQuitar((q) => ({
        ...q,
        enviando: false,
        error: textoError(
          err,
          t("sa_error_quitar", "No se pudo quitar el permiso."),
        ),
      }));
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4 text-start sm:px-6">
      <EncabezadoPagina
        icono={ShieldCheck}
        titulo={t("nav_admin_superadmins", "Superadministradores")}
        descripcion={t(
          "sa_desc",
          "Personas con acceso total al sitio, en todas las congregaciones.",
        )}
        acciones={
          puedeGestionar && !agregando ? (
            <Boton icono={ShieldPlus} onClick={() => setAgregando(true)}>
              {t("sa_agregar", "Agregar superadministrador")}
            </Boton>
          ) : null
        }
      />

      {aviso && (
        <Aviso tono="ok">
          {aviso}
        </Aviso>
      )}

      {datos && !carga.error && (
        <div className="grid grid-cols-3 gap-3">
          <Contador
            valor={datos.titulares.length}
            rotulo={t("sa_titulares", "Titulares")}
          />
          <Contador
            valor={datos.vigentes.length}
            rotulo={t("sa_vigentes_corto", "Vigentes")}
          />
          <Contador
            valor={datos.historial.length}
            rotulo={t("sa_historial", "Historial")}
          />
        </div>
      )}

      {datos && !puedeGestionar && (
        <Aviso tono="aviso">
          {t(
            "sa_solo_titular",
            "Solo los titulares pueden agregar o quitar superadministradores. Usted puede consultar la lista.",
          )}
        </Aviso>
      )}

      {agregando && puedeGestionar && (
        <AddSuperAdminPanel
          onListo={alAgregar}
          onCancelar={() => setAgregando(false)}
        />
      )}

      {cargando ? (
        <div className="flex justify-center py-10" role="status">
          <Tarjeta className="w-fit">
            <Loader2 className="h-6 w-6 animate-spin text-jw-foco" />
            <span className="sr-only">{t("per_cargando", "Cargando…")}</span>
          </Tarjeta>
        </div>
      ) : carga.error ? (
        <Aviso tono="error">{carga.error}</Aviso>
      ) : (
        <>
          {/* Titulares */}
          <section className="space-y-3" aria-labelledby="sa-t-titulares">
            <Tarjeta className="py-3">
              <TituloSeccion id="sa-t-titulares">
                {t("sa_titulares", "Titulares")}
              </TituloSeccion>
              <p className="mt-2 text-sm text-jw-texto-suave">
                {t(
                  "sa_titulares_ayuda",
                  "Siempre tienen el permiso y son los únicos que agregan o quitan a otros. Se definen en el servidor.",
                )}
              </p>
            </Tarjeta>
            {datos.titulares.length === 0 ? (
              <Aviso tono="aviso">
                {t(
                  "sa_sin_titulares",
                  "No hay titulares definidos en el servidor.",
                )}
              </Aviso>
            ) : (
              datos.titulares.map((f) => (
                <SuperAdminCard key={`t-${f.persona_id}`} fila={f} tipo="holder" />
              ))
            )}
          </section>

          {/* Vigentes */}
          <section className="space-y-3" aria-labelledby="sa-t-vigentes">
            <Tarjeta className="py-3">
              <TituloSeccion id="sa-t-vigentes">
                {t("sa_vigentes", "Superadministradores vigentes")}
              </TituloSeccion>
            </Tarjeta>
            {datos.vigentes.length === 0 ? (
              <Tarjeta>
                <p className="text-sm text-jw-texto-suave">
                  {t(
                    "sa_sin_vigentes",
                    "Todavía no se otorgó el permiso a nadie más que a los titulares.",
                  )}
                </p>
              </Tarjeta>
            ) : (
              datos.vigentes.map((f) => (
                <SuperAdminCard
                  key={`v-${f.id}`}
                  fila={f}
                  tipo="current"
                  puedeQuitar={puedeGestionar}
                  onQuitar={pedirQuitar}
                />
              ))
            )}
          </section>

          {/* Historial */}
          <section className="space-y-3" aria-labelledby="sa-t-historial">
            <Tarjeta className="py-3">
              <TituloSeccion id="sa-t-historial">
                {t("sa_historial", "Historial")}
              </TituloSeccion>
            </Tarjeta>
            {datos.historial.length === 0 ? (
              <Tarjeta>
                <p className="text-sm text-jw-texto-suave">
                  {t("per_sin_registros", "Sin registros.")}
                </p>
              </Tarjeta>
            ) : (
              datos.historial.map((f) => (
                <SuperAdminCard key={`h-${f.id}`} fila={f} tipo="past" />
              ))
            )}
          </section>
        </>
      )}

      <Confirmacion
        abierto={!!quitar.fila}
        titulo={t("sa_confirma_quitar_titulo", "¿Quitar el permiso de superadministrador?")}
        mensaje={
          quitar.fila
            ? t("sa_confirma_quitar_msg", {
                defaultValue:
                  "{{nombre}} dejará de tener acceso total al sitio. El historial se conserva.",
                nombre: quitar.fila.nombre,
              })
            : ""
        }
        tono="peligro"
        textoAceptar={t("sa_quitar", "Quitar permiso")}
        cargando={quitar.enviando}
        error={quitar.error}
        onAceptar={confirmarQuitar}
        onCancelar={() => setQuitar(QUITAR_CERRADO)}
      >
        <CampoArea
          id="sa-quitar-detalles"
          rows={3}
          maxLength={MAX_DETALLES}
          label={t("per_detalles", "Detalles")}
          value={quitar.detalles}
          error={quitar.errorCampo}
          placeholder={t("sa_ph_detalles_quitar", "Ej.: Terminó su colaboración")}
          ayuda={t(
            "sa_ayuda_detalles",
            "Opcional. Queda en el historial de superadministradores.",
          )}
          onChange={(ev) =>
            setQuitar((q) => ({ ...q, detalles: ev.target.value, errorCampo: "" }))
          }
        />
      </Confirmacion>
    </div>
  );
}

export default SuperAdminsPage;
