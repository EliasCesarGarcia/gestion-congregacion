/**
 * ARCHIVO: PersonAccess.jsx
 * UBICACIÓN: frontend/src/components/personas/PersonAccess.jsx
 * DESCRIPCIÓN: Tarjeta "Acceso a la aplicación" de la ficha: estado de la
 * cuenta, código de activación, bloqueo y desbloqueo. El backend decide quién
 * puede gestionar (puede_gestionar). El código se ve una sola vez.
 *
 * CAMBIOS (2026-12-18): se sacó el aviso amarillo "En espera de 24 horas...":
 * repetía la etiqueta "Bloqueada" y la tarjeta de la espera (AccessBlock).
 * `bloqueada` sigue contando espera_24h, así que Desbloquear no cambia.
 *
 * Props: persona (la ficha), sufijo (?volver=... para no perder el origen)
 */

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { Copy, History, KeyRound, Lock, LockOpen, MessageCircle } from "lucide-react";
import Tarjeta from "../ui/Tarjeta";
import TituloSeccion from "../ui/TituloSeccion";
import Boton from "../ui/Boton";
import GrupoBotones from "../ui/GrupoBotones";
import Etiqueta from "../ui/Etiqueta";
import Aviso from "../ui/Aviso";
import Confirmacion from "../ui/Confirmacion";
import { CampoArea, CampoSelect } from "../ui/Campo";
import AccessBlock from "./AccessBlock";
import { textoError } from "../../lib/gruposApi";

const CERRADO = { tipo: "", motivoId: "", detalles: "", enviando: false, error: "" };

// wa.me necesita solo dígitos; los celulares de Argentina llevan 549.
const enlaceWhatsApp = (contacto, texto) => {
  let n = String(contacto || "").startsWith("+") ? contacto.replace(/\D/g, "") : "";
  if (n.startsWith("54") && !n.startsWith("549")) n = `549${n.slice(2)}`;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
};

function PersonAccess({ persona, sufijo = "" }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [estado, setEstado] = useState(null);
  const [fallo, setFallo] = useState("");
  const [recarga, setRecarga] = useState(0);
  const [d, setD] = useState(CERRADO);
  const [codigo, setCodigo] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const [motivos, setMotivos] = useState([]);

  useEffect(() => {
    const control = new AbortController();
    axios
      .get("/api/personas/acceso", { params: { id: persona.id }, signal: control.signal })
      .then(({ data }) => {
        setEstado(data);
        setFallo("");
      })
      .catch((err) => {
        if (!axios.isCancel(err)) setFallo(textoError(err, "error"));
      });
    return () => control.abort();
  }, [persona.id, recarga]);

  useEffect(() => {
    if (d.tipo !== "bloquear") return;
    const control = new AbortController();
    axios
      .get("/api/personas/motivos", { params: { uso: "bloqueo" }, signal: control.signal })
      .then(({ data }) => setMotivos(Array.isArray(data.motivos) ? data.motivos : []))
      .catch(() => {});
    return () => control.abort();
  }, [d.tipo]);

  const fechaHora = (v) =>
    new Date(v).toLocaleString(i18n.language || "es", { dateStyle: "short", timeStyle: "short" });

  const aceptar = async () => {
    if (d.tipo === "bloquear" && !d.motivoId) {
      setD((x) => ({ ...x, error: t("acc_err_motivo", "Elija el motivo del bloqueo.") }));
      return;
    }
    setD((x) => ({ ...x, enviando: true, error: "" }));
    const cuerpo = { id: persona.id };
    if (d.detalles.trim()) cuerpo.detalles = d.detalles.trim();
    if (d.tipo === "bloquear") cuerpo.motivo_id = Number(d.motivoId);
    try {
      const { data } = await axios.post(`/api/personas/acceso/${d.tipo}`, cuerpo);
      setCodigo(d.tipo === "codigo" ? data : null);
      setCopiado(false);
      setD(CERRADO);
      setRecarga((r) => r + 1);
    } catch (err) {
      setD((x) => ({
        ...x,
        enviando: false,
        error: textoError(err, t("acc_error", "No se pudo completar la acción.")),
      }));
    }
  };

  const mensaje = codigo
    ? t("acc_mensaje", {
        defaultValue:
          "Hola {{nombre}}. Para activar su cuenta entre en {{url}} y escriba este código: {{codigo}} (vence el {{vence}}). No lo comparta con nadie.",
        nombre: persona.nombre,
        url: `${window.location.origin}/activar`,
        codigo: codigo.codigo,
        vence: fechaHora(codigo.vence),
      })
    : "";

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(mensaje);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };

  const bloqueos = estado?.bloqueos || [];
  const bloqueada = bloqueos.length > 0 || !!estado?.espera_24h;
  const manual = bloqueos.some((b) => b.tipo === "manual");
  const gestiona = !!estado?.puede_gestionar;
  const puedeCodigo = gestiona && persona.estado !== "BAJA" && !manual;
  const titulos = {
    codigo: [t("acc_t_codigo", "¿Generar un código de activación?"), t("acc_m_codigo", "El código anterior deja de servir. Vence a las 72 horas y se muestra una sola vez.")],
    bloquear: [t("acc_t_bloquear", "¿Bloquear el acceso?"), t("acc_m_bloquear", "La persona sigue de alta, pero no podrá ingresar hasta que se la desbloquee.")],
    desbloquear: [t("acc_t_desbloquear", "¿Desbloquear el acceso?"), t("acc_m_desbloquear", "La persona podrá volver a ingresar.")],
  }[d.tipo] || ["", ""];

  return (
    <Tarjeta className="space-y-4">
      <TituloSeccion alinear="inicio">{t("acc_titulo", "Acceso a la aplicación")}</TituloSeccion>

      {fallo && <Aviso tono="error">{fallo === "error" ? t("acc_err_estado", "No se pudo consultar el acceso.") : fallo}</Aviso>}

      {!estado && !fallo && <p className="text-sm">{t("acc_cargando", "Cargando…")}</p>}

      {estado && (
        <>
          <div className="flex flex-wrap gap-2">
            <Etiqueta tono={estado.tiene_cuenta ? "ok" : "neutro"}>
              {estado.tiene_cuenta ? t("acc_con_cuenta", "Con cuenta") : t("acc_sin_cuenta", "Sin cuenta")}
            </Etiqueta>
            {bloqueada && <Etiqueta tono="error">{t("acc_bloqueada", "Bloqueada")}</Etiqueta>}
          </div>
          {estado.tiene_cuenta && (
            <p className="text-sm break-words">
              <strong>{t("acc_usuario", "Usuario")}:</strong> {estado.usuario}
            </p>
          )}
          {estado.invitacion_vence && !codigo && (
            <p className="text-sm">
              <strong>{t("acc_pendiente", "Código pendiente, vence")}:</strong> {fechaHora(estado.invitacion_vence)}
            </p>
          )}
          {bloqueos.map((b) => (
            <AccessBlock key={`${b.tipo}-${b.bloqueado_at}`} bloqueo={b} />
          ))}

          {codigo && (
            <div className="space-y-3 rounded-control border border-jw-borde-control p-3">
              <p className="text-xs font-bold">{t("acc_codigo", "Código de activación")}:</p>
              <p dir="ltr" className="text-2xl font-bold tracking-widest tabular-nums select-all break-words">
                {codigo.codigo}
              </p>
              <p className="text-sm">
                {t("acc_una_vez", "Cópielo ahora: al salir de esta pantalla no se vuelve a mostrar.")}
              </p>
              <GrupoBotones>
                <Boton variante="suave" icono={Copy} onClick={copiar} corto={copiado ? t("acc_copiado", "Copiado") : t("acc_copiar_c", "Copiar")}>
                  {copiado ? t("acc_copiado", "Copiado") : t("acc_copiar", "Copiar mensaje")}
                </Boton>
                <Boton variante="exito" icono={MessageCircle} onClick={() => window.open(enlaceWhatsApp(persona.contacto, mensaje), "_blank", "noopener")}>
                  WhatsApp
                </Boton>
              </GrupoBotones>
            </div>
          )}

          {!gestiona && (
            <p className="text-sm text-jw-texto-suave">
              {t("acc_sin_permiso", "Nadie gestiona su propio acceso, y las cuentas con cargo las gestiona un superadministrador.")}
            </p>
          )}
          {gestiona && (
            <GrupoBotones>
              {puedeCodigo && (
                <Boton variante="suave" icono={KeyRound} onClick={() => setD({ ...CERRADO, tipo: "codigo" })} corto={t("acc_generar_c", "Código")}>
                  {t("acc_generar", "Generar código")}
                </Boton>
              )}
              {!manual && (estado.tiene_cuenta || estado.invitacion_vence) && (
                <Boton variante="peligro" icono={Lock} onClick={() => setD({ ...CERRADO, tipo: "bloquear" })}>
                  {t("acc_bloquear", "Bloquear")}
                </Boton>
              )}
              {bloqueada && (
                <Boton variante="exito" icono={LockOpen} onClick={() => setD({ ...CERRADO, tipo: "desbloquear" })}>
                  {t("acc_desbloquear", "Desbloquear")}
                </Boton>
              )}
            </GrupoBotones>
          )}
          <Boton variante="suave" icono={History} onClick={() => navigate(`/personas/${persona.id}/acceso${sufijo}`)}>
            {t("acc_ver_historial", "Ver historial")}
          </Boton>
        </>
      )}

      <Confirmacion
        abierto={!!d.tipo}
        titulo={titulos[0]}
        mensaje={titulos[1]}
        tono={d.tipo === "bloquear" ? "peligro" : "normal"}
        cargando={d.enviando}
        error={d.error}
        onAceptar={aceptar}
        onCancelar={() => setD(CERRADO)}
      >
        {(d.tipo === "bloquear" || d.tipo === "desbloquear") && (
          <div className="space-y-6">
            {d.tipo === "bloquear" && (
              <CampoSelect
                id="acc-motivo"
                label={t("acc_motivo", "Motivo")}
                obligatorio
                value={d.motivoId}
                onChange={(e) => setD((x) => ({ ...x, motivoId: e.target.value, error: "" }))}
              >
                <option value="">{t("per_elegir", "Elegir…")}</option>
                {motivos.map((m) => (
                  <option key={m.id} value={m.id}>{m.nombre}</option>
                ))}
              </CampoSelect>
            )}
            <CampoArea
              id="acc-detalles"
              rows={3}
              maxLength={600}
              label={t("acc_detalles", "Detalles")}
              placeholder={t("acc_ph_detalles", "Ej.: Lo conversado con la persona")}
              ayuda={t("acc_ayuda_detalles", "Opcional. Queda en el historial.")}
              value={d.detalles}
              onChange={(e) => setD((x) => ({ ...x, detalles: e.target.value, error: "" }))}
            />
          </div>
        )}
      </Confirmacion>
    </Tarjeta>
  );
}

export default PersonAccess;
