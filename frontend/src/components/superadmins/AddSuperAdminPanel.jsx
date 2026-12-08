/**
 * ARCHIVO: AddSuperAdminPanel.jsx
 * UBICACIÓN: frontend/src/components/superadmins/AddSuperAdminPanel.jsx
 * DESCRIPCIÓN: Panel para otorgar el permiso de superadministrador. Solo lo
 * ve un titular (el servidor vuelve a exigirlo).
 *
 * Flujo: 1) elegir la congregación (SelectorCongregacion: la persona tiene que
 * pertenecer a una congregación cargada en el sitio) -> 2) buscar y elegir a
 * la persona con PersonPicker (se escribe, la lista se filtra y se puede
 * desplazar; solo personas en ALTA de esa congregación; para elegir otra se
 * vuelve a escribir en el mismo campo) -> 3) detalles opcionales ->
 * "Otorgar permiso" -> diálogo de confirmación que avisa del alcance ->
 * POST /api/admin/superadmins/agregar.
 *
 * Si falta algo se marca en cada campo sin borrar lo escrito. Los errores del
 * servidor se muestran dentro del diálogo, sin cerrarlo.
 *
 * ESPACIADO: 0,75 rem entre cada etiqueta y su caja (lo hacen los campos),
 * 1,5 rem entre un campo y el siguiente bloque y 2 rem entre el último campo
 * y los botones.
 *
 * Props: onListo(texto) al terminar bien, onCancelar().
 *
 * Reglas del proyecto: texto a la izquierda; textos con t("clave", "Español");
 * colores jw-*; tamaños en rem; propiedades lógicas; campos y botones
 * compartidos (Campo, Boton, Confirmacion).
 */

import { useState } from "react";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { ShieldPlus } from "lucide-react";
import Boton from "../ui/Boton";
import GrupoBotones from "../ui/GrupoBotones";
import Confirmacion from "../ui/Confirmacion";
import PersonPicker from "../ui/PersonPicker";
import Tarjeta from "../ui/Tarjeta";
import TituloSeccion from "../ui/TituloSeccion";
import { CampoArea } from "../ui/Campo";
import SelectorCongregacion from "../SelectorCongregacion";
import { textoError } from "../../lib/gruposApi";

const MAX_DETALLES = 600;

const CONFIRMAR_CERRADO = { abierto: false, enviando: false, error: "" };

function AddSuperAdminPanel({ onListo, onCancelar }) {
  const { t } = useTranslation();

  const [congregacionId, setCongregacionId] = useState("");
  const [congregacion, setCongregacion] = useState(null);
  const [persona, setPersona] = useState(null);
  const [detalles, setDetalles] = useState("");
  const [errores, setErrores] = useState({});
  const [confirmar, setConfirmar] = useState(CONFIRMAR_CERRADO);

  const cambiarCongregacion = (id, c) => {
    setCongregacionId(id);
    setCongregacion(c || null);
    // La persona elegida era de otra congregación: ya no vale.
    setPersona(null);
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
    <Tarjeta className="space-y-6">
      <TituloSeccion alinear="inicio">
        {t("sa_agregar_titulo", "Agregar superadministrador")}
      </TituloSeccion>

      <form onSubmit={alEnviar} noValidate className="flex flex-col gap-6">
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

        {/* 2. Persona (con la clave de la congregación: si cambia, se reinicia) */}
        {congregacionId && (
          <PersonPicker
            key={congregacionId}
            id="sa-add-persona"
            label={t("sa_buscar_persona", "Buscar persona")}
            obligatorio
            congregacionId={congregacionId}
            value={persona}
            onChange={elegirPersona}
            error={errores.persona}
            ayuda={t(
              "sa_ayuda_persona",
              "Solo se ofrecen personas en alta de la congregación elegida.",
            )}
          />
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

        {/* 1,5 rem de separación + 0,5 rem = 2 rem entre el último campo y los botones */}
        <div className="pt-2">
          <GrupoBotones alinear="fin">
            <Boton variante="suave" onClick={onCancelar}>
              {t("ui_cancelar", "Cancelar")}
            </Boton>
            <Boton
              type="submit"
              icono={ShieldPlus}
              corto={t("sa_otorgar_corto", "Otorgar")}
            >
              {t("sa_otorgar", "Otorgar permiso")}
            </Boton>
          </GrupoBotones>
        </div>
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
        textoAceptar={t("sa_otorgar", "Otorgar permiso")}
        cargando={confirmar.enviando}
        error={confirmar.error}
        onAceptar={otorgar}
        onCancelar={() => setConfirmar(CONFIRMAR_CERRADO)}
      />
    </Tarjeta>
  );
}

export default AddSuperAdminPanel;