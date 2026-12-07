/**
 * ARCHIVO: AddSuperAdminPanel.jsx
 * UBICACIÓN: frontend/src/components/superadmins/AddSuperAdminPanel.jsx
 * DESCRIPCIÓN: Panel para otorgar el permiso de superadministrador. Solo lo
 * ve un titular (el servidor vuelve a exigirlo).
 *
 * Flujo: 1) elegir la congregación (SelectorCongregacion: la persona tiene que
 * pertenecer a una congregación cargada en el sitio) -> 2) buscar y elegir a
 * la persona (solo en ALTA, de esa congregación) -> 3) detalles opcionales ->
 * "Otorgar permiso" -> diálogo de confirmación que avisa del alcance ->
 * POST /api/admin/superadmins/agregar.
 *
 * Si falta algo se marca en cada campo sin borrar lo escrito. Los errores del
 * servidor se muestran dentro del diálogo, sin cerrarlo.
 *
 * Props: onListo(texto) al terminar bien, onCancelar().
 *
 * Reglas del proyecto: texto a la izquierda; textos con t("clave", "Español");
 * colores jw-*; tamaños en rem; propiedades lógicas; campos y botones
 * compartidos (Campo, Boton, Confirmacion).
 */

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { Loader2, ShieldPlus } from "lucide-react";
import Boton from "../ui/Boton";
import GrupoBotones from "../ui/GrupoBotones";
import Confirmacion from "../ui/Confirmacion";
import Etiqueta from "../ui/Etiqueta";
import Tarjeta from "../ui/Tarjeta";
import TituloSeccion from "../ui/TituloSeccion";
import LineaRotulada from "../ui/LineaRotulada";
import { CampoArea, CampoTexto } from "../ui/Campo";
import SelectorCongregacion from "../SelectorCongregacion";
import { textoError } from "../../lib/gruposApi";

const ESPERA_MS = 300;
const LIMITE = 8;
const MAX_DETALLES = 600;

const CONFIRMAR_CERRADO = { abierto: false, enviando: false, error: "" };

function AddSuperAdminPanel({ onListo, onCancelar }) {
  const { t } = useTranslation();

  const [congregacionId, setCongregacionId] = useState("");
  const [congregacion, setCongregacion] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [qFirme, setQFirme] = useState("");
  const [persona, setPersona] = useState(null);
  const [detalles, setDetalles] = useState("");
  const [errores, setErrores] = useState({});
  const [confirmar, setConfirmar] = useState(CONFIRMAR_CERRADO);
  // `clave` dice a qué búsqueda pertenece la lista (si no coincide, está buscando).
  const [resultado, setResultado] = useState({
    clave: "",
    lista: [],
    total: 0,
    error: false,
  });

  const clave = `${congregacionId}|${qFirme}`;
  const buscando = congregacionId !== "" && resultado.clave !== clave;

  // Pausa de 300 ms desde la última tecla.
  useEffect(() => {
    const espera = setTimeout(() => setQFirme(busqueda.trim()), ESPERA_MS);
    return () => clearTimeout(espera);
  }, [busqueda]);

  // Búsqueda de personas en ALTA de la congregación elegida.
  useEffect(() => {
    if (!congregacionId) return;
    const control = new AbortController();
    const claveActual = `${congregacionId}|${qFirme}`;
    axios
      .get("/api/personas/buscar", {
        params: {
          congregacion_id: congregacionId,
          q: qFirme,
          estado: "ALTA",
          page: 1,
          limit: LIMITE,
        },
        signal: control.signal,
      })
      .then(({ data }) =>
        setResultado({
          clave: claveActual,
          lista: Array.isArray(data.personas) ? data.personas : [],
          total: Number(data.total) || 0,
          error: false,
        }),
      )
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setResultado({ clave: claveActual, lista: [], total: 0, error: true });
      });
    return () => control.abort();
  }, [congregacionId, qFirme]);

  const cambiarCongregacion = (id, c) => {
    setCongregacionId(id);
    setCongregacion(c || null);
    // La persona elegida era de otra congregación: ya no vale.
    setPersona(null);
    setBusqueda("");
    setErrores((e) => ({ ...e, congregacion: "", persona: "" }));
  };

  const elegirPersona = (p) => {
    setPersona(p);
    setErrores((e) => ({ ...e, persona: "" }));
  };

  const nombreDe = (p) => `${p.apellido} ${p.nombre}`;

  const alEnviar = (ev) => {
    ev.preventDefault();
    const e = {};
    if (!congregacionId) {
      e.congregacion = t("sa_err_congregacion", "Elija la congregación.");
    }
    if (!persona) {
      e.persona = t("sa_err_persona", "Elija a la persona.");
    }
    if (detalles.length > MAX_DETALLES) {
      e.detalles = t("sa_err_detalles", "Máximo 600 caracteres.");
    }
    setErrores(e);
    if (Object.keys(e).length > 0) {
      const primero = ["congregacion", "persona", "detalles"].find((k) => e[k]);
      document.getElementById(`sa-add-${primero}`)?.focus();
      return;
    }
    setConfirmar({ abierto: true, enviando: false, error: "" });
  };

  const otorgar = async () => {
    setConfirmar((c) => ({ ...c, enviando: true, error: "" }));
    try {
      await axios.post("/api/admin/superadmins/agregar", {
        persona_id: persona.id,
        detalles: detalles.trim(),
      });
      onListo(
        t("sa_agregado_ok", {
          defaultValue: "{{nombre}} ahora es superadministrador.",
          nombre: nombreDe(persona),
        }),
      );
    } catch (err) {
      setConfirmar({
        abierto: true,
        enviando: false,
        error: textoError(
          err,
          t("sa_error_agregar", "No se pudo otorgar el permiso."),
        ),
      });
    }
  };

  const nombreCong = congregacion
    ? `${congregacion.nombre}${
        congregacion.numero_congregacion
          ? ` (${congregacion.numero_congregacion})`
          : ""
      }`
    : "";

  return (
    <Tarjeta className="space-y-4">
      <TituloSeccion>
        {t("sa_agregar_titulo", "Agregar superadministrador")}
      </TituloSeccion>

      <form onSubmit={alEnviar} noValidate className="space-y-4">
        {/* 1. Congregación */}
        <SelectorCongregacion
          id="sa-add-congregacion"
          label={t("per_congregacion", "Congregación")}
          obligatorio
          value={congregacionId}
          onChange={cambiarCongregacion}
          error={errores.congregacion}
          ayuda={t(
            "sa_ayuda_congregacion",
            "La persona tiene que pertenecer a una congregación cargada en el sitio.",
          )}
        />

        {/* 2. Persona */}
        {congregacionId && (
          <div className="space-y-2">
            {persona ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-jw-borde-control bg-jw-card px-3 py-2">
                <p className="min-w-0 break-words text-sm text-jw-text-main">
                  <LineaRotulada rotulo={t("sa_persona_elegida", "Persona elegida")}>
                    {nombreDe(persona)} · {t("per_id", "ID")} {persona.id}
                  </LineaRotulada>
                </p>
                <Boton variante="suave" onClick={() => setPersona(null)}>
                  {t("sa_cambiar_persona", "Cambiar")}
                </Boton>
              </div>
            ) : (
              <>
                <CampoTexto
                  id="sa-add-persona"
                  label={t("sa_buscar_persona", "Buscar persona")}
                  obligatorio
                  value={busqueda}
                  error={errores.persona}
                  autoComplete="off"
                  maxLength={100}
                  placeholder={t("sa_ph_buscar", "Escriba el apellido o el nombre")}
                  ayuda={t(
                    "sa_ayuda_persona",
                    "Solo se ofrecen personas en alta de la congregación elegida.",
                  )}
                  onChange={(ev) => setBusqueda(ev.target.value)}
                />
                <div aria-live="polite">
                  {buscando ? (
                    <p
                      className="flex items-center gap-2 text-xs text-jw-texto-suave"
                      role="status"
                    >
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      {t("sc_buscando", "Buscando…")}
                    </p>
                  ) : resultado.error ? (
                    <p className="text-xs text-jw-peligro">
                      {t("sa_error_buscar", "No se pudo buscar a las personas.")}
                    </p>
                  ) : resultado.lista.length === 0 ? (
                    <p className="text-xs text-jw-texto-suave">
                      {t("sa_sin_personas", "No hay personas que coincidan.")}
                    </p>
                  ) : (
                    <>
                      <ul className="divide-y divide-jw-borde-suave overflow-hidden rounded-control border border-jw-borde-control bg-jw-card">
                        {resultado.lista.map((p) => (
                          <li key={p.id}>
                            <button
                              type="button"
                              onClick={() => elegirPersona(p)}
                              className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-start text-sm text-jw-text-main transition-colors hover:bg-jw-hover active:bg-jw-presionado focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-jw-foco"
                            >
                              <span className="min-w-0 flex-1 break-words font-medium">
                                {nombreDe(p)}
                              </span>
                              <span className="text-xs tabular-nums text-jw-texto-suave">
                                {t("per_id", "ID")} {p.id}
                              </span>
                              {p.situacion_2 && <Etiqueta>{p.situacion_2}</Etiqueta>}
                            </button>
                          </li>
                        ))}
                      </ul>
                      {resultado.total > resultado.lista.length && (
                        <p className="mt-1 text-xs text-jw-texto-suave">
                          {t("sc_mostrando", {
                            defaultValue:
                              "Se muestran {{n}} de {{total}}. Escribí para acotar.",
                            n: resultado.lista.length,
                            total: resultado.total,
                          })}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* 3. Detalles */}
        <CampoArea
          id="sa-add-detalles"
          rows={3}
          maxLength={MAX_DETALLES}
          label={t("per_detalles", "Detalles")}
          value={detalles}
          error={errores.detalles}
          placeholder={t(
            "sa_ph_detalles",
            "Ej.: Administrará el sitio mientras el titular está de viaje",
          )}
          ayuda={t(
            "sa_ayuda_detalles",
            "Opcional. Queda en el historial de superadministradores.",
          )}
          onChange={(ev) => setDetalles(ev.target.value)}
        />

        <GrupoBotones alinear="fin">
          <Boton variante="suave" onClick={onCancelar}>
            {t("ui_cancelar", "Cancelar")}
          </Boton>
          <Boton type="submit" icono={ShieldPlus}>
            {t("sa_otorgar", "Otorgar permiso")}
          </Boton>
        </GrupoBotones>
      </form>

      <Confirmacion
        abierto={confirmar.abierto}
        titulo={t("sa_confirma_agregar_titulo", "¿Otorgar el permiso de superadministrador?")}
        mensaje={
          persona
            ? t("sa_confirma_agregar_msg", {
                defaultValue:
                  "{{nombre}} ({{congregacion}}) podrá ver y administrar todo el sitio, de todas las congregaciones. Quedará registrado en el historial.",
                nombre: nombreDe(persona),
                congregacion: nombreCong,
              })
            : ""
        }
        cargando={confirmar.enviando}
        error={confirmar.error}
        onAceptar={otorgar}
        onCancelar={() => setConfirmar(CONFIRMAR_CERRADO)}
      />
    </Tarjeta>
  );
}

export default AddSuperAdminPanel;
