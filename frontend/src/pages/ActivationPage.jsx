/**
 * ARCHIVO: ActivationPage.jsx
 * UBICACIÓN: frontend/src/pages/ActivationPage.jsx
 * DESCRIPCIÓN: Activación de cuenta por código (pública, ruta /activar):
 * 1) código, 2) "¿Es usted?", 3) usuario y contraseña. El backend valida todo.
 * El código nunca va en la dirección ni se guarda en el navegador.
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import StepProgress from "../components/ui/StepProgress";
import Boton from "../components/ui/Boton";
import GrupoBotones from "../components/ui/GrupoBotones";
import Aviso from "../components/ui/Aviso";
import { CampoClave, CampoTexto } from "../components/ui/Campo";

// Máscara XXXX-XXXX-XXXX.
const mascara = (v) =>
  v.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 12).replace(/(.{4})(?=.)/g, "$1-");

function ActivationPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [paso, setPaso] = useState(0);
  const [codigo, setCodigo] = useState("");
  const [persona, setPersona] = useState(null);
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [repetida, setRepetida] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [sugerencia, setSugerencia] = useState("");
  const [final, setFinal] = useState(""); // "" | "activada" | "rechazado"

  const minimo = persona?.clave_minima || 12;
  const requisitos = [
    [clave.length >= minimo, t("act_req_largo", { defaultValue: "{{n}} caracteres o más", n: minimo })],
    [/\p{Lu}/u.test(clave), t("act_req_mayus", "Una mayúscula")],
    [/\p{Nd}/u.test(clave), t("act_req_numero", "Un número")],
    [/[^\p{L}\p{Nd}\s]/u.test(clave), t("act_req_simbolo", "Un símbolo")],
    [!!clave && clave === repetida, t("act_req_igual", "Las dos contraseñas coinciden")],
  ];

  const pedir = async (ruta, cuerpo, alTerminar) => {
    setEnviando(true);
    setError("");
    setSugerencia("");
    try {
      const { data } = await axios.post(`/api/activar/${ruta}`, cuerpo);
      alTerminar(data);
    } catch (err) {
      setError(err.response?.data?.error || t("act_error", "No se pudo conectar. Intente de nuevo."));
      setSugerencia(err.response?.data?.sugerencia || "");
    } finally {
      setEnviando(false);
    }
  };

  const verificar = (e) => {
    e.preventDefault();
    if (codigo.replace(/-/g, "").length !== 12) {
      setError(t("act_err_codigo", "El código tiene 12 caracteres."));
      return;
    }
    pedir("verificar", { codigo }, (data) => {
      setPersona(data);
      setUsuario(data.usuario_actual || "");
      setPaso(1);
    });
  };

  const rechazar = () =>
    pedir("rechazar", { codigo }, () => {
      setCodigo("");
      setFinal("rechazado");
    });

  const activar = (e) => {
    e.preventDefault();
    if (!usuario.trim() || requisitos.some(([ok]) => !ok)) {
      setError(t("act_err_datos", "Complete el usuario y cumpla todos los requisitos."));
      return;
    }
    pedir("confirmar", { codigo, usuario, clave }, (data) => {
      setUsuario(data.usuario);
      setCodigo("");
      setClave("");
      setRepetida("");
      setFinal("activada");
    });
  };

  const pasos = [
    t("act_paso_codigo", "Código"),
    t("act_paso_identidad", "Identidad"),
    t("act_paso_cuenta", "Cuenta"),
  ];

  return (
    <div className="fixed inset-0 z-[200] overflow-y-auto bg-jw-navy/40 backdrop-blur-3xl">
      <div className="flex min-h-full items-center justify-center p-4">
        {/* Sin overflow-hidden: la barra de pasos necesita quedar fija */}
        <div className="w-full max-w-[24rem] rounded-hoja border border-jw-borde-suave bg-jw-card text-start text-jw-text-main shadow-hoja">
          <div className="rounded-t-hoja border-b-4 border-jw-blue bg-jw-navy p-4 text-center text-jw-text-light">
            <h1 className="text-lg font-bold leading-tight">{t("act_titulo", "Activar mi cuenta")}</h1>
          </div>
          {!final && <StepProgress pasos={pasos} actual={paso} />}

          <div className="p-5 space-y-6">
            {error && <Aviso tono="error">{error}</Aviso>}

            {final === "activada" && (
              <>
                <Aviso tono="ok">{t("act_listo", "Su cuenta quedó activada.")}</Aviso>
                <p className="text-sm"><strong>{t("act_usuario", "Usuario")}:</strong> {usuario}</p>
                <Boton className="w-full" onClick={() => navigate("/login")}>{t("act_ingresar", "Ingresar")}</Boton>
              </>
            )}

            {final === "rechazado" && (
              <>
                <Aviso tono="aviso">
                  {t("act_rechazado", "El código fue anulado. Avise a un anciano para que le entregue el suyo.")}
                </Aviso>
                <Boton className="w-full" onClick={() => navigate("/login")}>{t("act_volver_ingreso", "Ir al ingreso")}</Boton>
              </>
            )}

            {!final && paso === 0 && (
              <form onSubmit={verificar} noValidate>
                <CampoTexto
                  id="act-codigo"
                  label={t("act_codigo", "Código de activación")}
                  obligatorio
                  placeholder="XXXX-XXXX-XXXX"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  dir="ltr"
                  ayuda={t("act_ayuda_codigo", "Se lo entrega un anciano. Vence a las 72 horas.")}
                  value={codigo}
                  onChange={(e) => setCodigo(mascara(e.target.value))}
                />
                <GrupoBotones alinear="completo" className="mt-8">
                  <Boton variante="suave" onClick={() => navigate("/login")}>{t("ui_cancelar", "Cancelar")}</Boton>
                  <Boton type="submit" disabled={enviando}>{t("act_continuar", "Continuar")}</Boton>
                </GrupoBotones>
              </form>
            )}

            {!final && paso === 1 && persona && (
              <>
                <h2 className="text-lg font-bold">{t("act_es_usted", "¿Es usted?")}</h2>
                <div className="rounded-control border border-jw-borde-control p-3 text-sm space-y-2">
                  <p className="text-base font-semibold break-words">{persona.apellido} {persona.nombre}</p>
                  <p className="break-words"><strong>{t("act_congregacion", "Congregación")}:</strong> {persona.congregacion}</p>
                </div>
                <GrupoBotones alinear="completo">
                  <Boton variante="peligro" onClick={rechazar} disabled={enviando}>{t("act_no_soy", "No soy yo")}</Boton>
                  <Boton onClick={() => { setError(""); setPaso(2); }} disabled={enviando}>{t("act_soy", "Sí, soy yo")}</Boton>
                </GrupoBotones>
              </>
            )}

            {!final && paso === 2 && (
              <form onSubmit={activar} noValidate className="space-y-6">
                <CampoTexto
                  id="act-usuario"
                  label={t("act_usuario", "Usuario")}
                  obligatorio
                  maxLength={40}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={t("act_ph_usuario", "Ej.: juanperez")}
                  ayuda={t("act_ayuda_usuario", "De 3 a 40 caracteres, sin espacios.")}
                  value={usuario}
                  onChange={(e) => setUsuario(e.target.value.replace(/\s/g, ""))}
                />
                {sugerencia && (
                  <Boton variante="suave" className="w-full" onClick={() => { setUsuario(sugerencia); setSugerencia(""); setError(""); }}>
                    {t("act_usar", { defaultValue: "Usar {{u}}", u: sugerencia })}
                  </Boton>
                )}
                <CampoClave
                  id="act-clave"
                  label={t("act_clave", "Contraseña nueva")}
                  obligatorio
                  autoComplete="new-password"
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                />
                <CampoClave
                  id="act-repetida"
                  label={t("act_repetir", "Repetir contraseña")}
                  obligatorio
                  autoComplete="new-password"
                  value={repetida}
                  onChange={(e) => setRepetida(e.target.value)}
                />
                <ul className="text-sm space-y-1">
                  {requisitos.map(([ok, texto]) => (
                    <li key={texto} className={ok ? "font-semibold" : ""}>
                      <span aria-hidden="true">{ok ? "✓ " : "○ "}</span>
                      {texto}
                      <span className="sr-only">{ok ? t("act_cumplido", " (cumplido)") : t("act_pendiente", " (pendiente)")}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2">
                  <Boton type="submit" className="w-full" disabled={enviando}>
                    {enviando ? t("ui_procesando", "Procesando…") : t("act_activar", "Activar cuenta")}
                  </Boton>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ActivationPage;
