/**
 * ARCHIVO: LoginPage.jsx
 * UBICACIÓN: frontend/src/pages/LoginPage.jsx
 * DESCRIPCIÓN: Centro de autenticación y recuperación de cuenta.
 * Gestiona el acceso principal, la identificación de usuarios mediante ID/Congregación
 * o Teléfono, y el flujo de seguridad para restablecimiento de claves mediante PIN.
 *
 * FUNCIONALIDADES CLAVE:
 * - Autenticación unimodal (Login directo).
 * - Recuperación de Usuario y Contraseña con verificación de identidad.
 * - Validación de fortaleza de claves en tiempo real.
 * - Captura proactiva de autocompletado del navegador para mejorar UX.
 *
 * T1 (diseño): la ventana usa los componentes compartidos (CampoTexto,
 * CampoClave, Boton, Aviso, TituloSeccion) y solo variables de tema (jw-*), así
 * que sigue los temas y horarios. Campos con fondo claro y tinte del tema,
 * botones con borde visible, texto alineado al inicio (solo los títulos van
 * centrados), tamaños en rem, textos con t() y propiedades lógicas.
 * Sugerencias de diseño (nivel Apple/Google), ya aplicadas:
 *  - Etiquetas flotantes en todos los campos (prop `flotante` de Campo.jsx).
 *  - Medidor de fuerza de la clave nueva (4 tramos, con texto: no solo color).
 *  - Sacudida suave de la ventana cuando algo falla, como el login de macOS.
 *    Usa la Web Animations API y no se hace si la persona pidió "reducir
 *    movimiento" en su sistema.
 * Cambios de comportamiento (todos chicos):
 *  - El login es un <form>: Enter envía y los administradores de contraseñas
 *    del navegador lo reconocen.
 *  - Los errores del PIN y de la nueva clave ahora se muestran en pantalla
 *    (antes se guardaban pero no se dibujaban).
 *  - Al llegar a "Nueva seguridad" se vacían los campos de clave, para que no
 *    queden valores del login.
 *  - maskEmail ya no falla con nombres de correo de uno o dos caracteres.
 */

import React, { useState, useContext, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import axios from "axios";
import {
  CheckCircle2,
  Circle,
  HelpCircle,
  Lock,
  RefreshCcw,
} from "lucide-react";
import { AppContext } from "../context/AppContext";
import Aviso from "../components/ui/Aviso";
import Boton from "../components/ui/Boton";
import { CampoClave, CampoTexto } from "../components/ui/Campo";
import TituloSeccion from "../components/ui/TituloSeccion";

// Enlaces de texto de la pantalla de acceso (¿Olvidó su usuario?, etc.)
const CLASE_ENLACE =
  "min-h-8 rounded-sm text-sm font-medium text-jw-text-main underline decoration-jw-borde-control underline-offset-4 transition-colors hover:text-jw-foco hover:decoration-jw-foco focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jw-foco";

const INPUTS_VACIOS = {
  username: "",
  password: "",
  persona_id: "",
  numero_cong: "",
  telefono: "",
  pin: "",
  confirmPass: "",
};

function LoginPage() {
  const { t } = useTranslation();

  // --- 1. CONTEXTO Y REDIRECCIÓN ---
  const { login, user } = useContext(AppContext);

  // --- 2. ESTADOS DE CONTROL DE FLUJO ---

  // step: Controla la vista actual (login, identify, verify_pin, new_pass, success)
  const [step, setStep] = useState("login");
  // recoveryType: Define si el usuario está recuperando su alias ('user') o su clave ('pass')
  const [recoveryType, setRecoveryType] = useState("");

  // Estados de interfaz y feedback
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [tempEmail, setTempEmail] = useState(""); // Email enmascarado para confirmación visual

  // Ventana del login: se sacude cuando aparece un error
  const tarjetaRef = useRef(null);
  useEffect(() => {
    if (!errorMsg || !tarjetaRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const d = "0.5rem";
    tarjetaRef.current.animate(
      [
        { transform: "translateX(0)" },
        { transform: `translateX(-${d})` },
        { transform: `translateX(${d})` },
        { transform: `translateX(-${d})` },
        { transform: `translateX(calc(${d} / 2))` },
        { transform: "translateX(0)" },
      ],
      { duration: 420, easing: "cubic-bezier(0.36, 0.07, 0.19, 0.97)" },
    );
  }, [errorMsg]);

  // --- 3. GESTIÓN DE ENTRADAS DE DATOS ---
  const [inputs, setInputs] = useState(INPUTS_VACIOS);

  /**
   * --- CAPTCHA TURNSTILE (SEGURIDAD) ---
   * Registramos el script de Cloudflare y la función de retorno
   * para validar que el usuario es un humano antes de permitir el login.
   */
  const [turnstileToken, setTurnstileToken] = useState("");

  useEffect(() => {
    // Definimos la función de éxito de forma que React y Cloudflare la vean
    const handleSuccess = (token) => {
      console.log("✅ Captcha verificado exitosamente");
      setTurnstileToken(token);
    };

    // Cargamos el script solo si no existe
    const scriptId = "cf-turnstile-script";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    // Intervalo de seguridad para renderizar el widget cuando el script esté listo
    const checkTurnstile = setInterval(() => {
      if (window.turnstile) {
        clearInterval(checkTurnstile);
        window.turnstile.render(".cf-turnstile", {
          sitekey: "0x4AAAAAAD0Bx-U3gMoKixPe", // Tu Site Key
          callback: handleSuccess, // Pasamos la función directamente, NO como texto
          "expired-callback": () => setTurnstileToken(""),
          "error-callback": () => setTurnstileToken(""),
        });
      }
    }, 500);

    return () => {
      clearInterval(checkTurnstile);
      // Opcional: Limpiar el widget al salir de la página
      if (window.turnstile) {
        try {
          window.turnstile.remove();
        } catch {
          // Ignoramos el error si el widget ya no existe en el DOM
        }
      }
    };
  }, []);

  // Efecto de seguridad: Si ya hay sesión activa, redirigir al Dashboard de inmediato
  useEffect(() => {
    if (user) window.location.href = "/";
  }, [user]);

  /**
   * Captura de Autocompletado:
   * Detecta si el navegador inyecta credenciales guardadas para evitar que el usuario
   * tenga que escribir dos veces, optimizando la métrica de conversión (SEO 2026).
   */
  useEffect(() => {
    // Intentar capturar datos si el navegador autocompleta al cargar
    const timer = setTimeout(() => {
      const userField = document.getElementById("login-usuario");
      const passField = document.getElementById("login-clave");

      if (userField?.value || passField?.value) {
        setInputs((prev) => ({
          ...prev,
          username: userField?.value || prev.username,
          password: passField?.value || prev.password,
        }));
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [step]);

  // --- 4. LÓGICA DE VALIDACIÓN (REQUISITOS DE SEGURIDAD) ---
  const hasUpper = /[A-Z]/.test(inputs.password);
  const hasNumber = /\d/.test(inputs.password);
  const hasSymbol = /[!@#$%^&*]/.test(inputs.password);
  const hasMin = inputs.password.length >= 8;
  const passwordsMatch =
    inputs.password === inputs.confirmPass && inputs.confirmPass !== "";

  // canSavePassword: Solo permite guardar si cumple todos los criterios de seguridad institucional
  const canSavePassword =
    hasUpper && hasNumber && hasSymbol && hasMin && passwordsMatch;
  // canSendPin: Verifica que los campos de identidad tengan el formato mínimo correcto
  const canSendPin =
    (inputs.persona_id && inputs.numero_cong.length >= 4) ||
    inputs.telefono.length === 8;

  // --- 5. FUNCIONES AUXILIARES ---

  /**
   * maskEmail: Protege la privacidad del usuario al mostrar el destino del PIN.
   * @example "j****n@dominio.com"
   */
  const maskEmail = (email) => {
    if (!email) return "";
    const [name, domain] = email.split("@");
    if (name.length <= 2) return `${name[0]}*@${domain}`;
    return `${name[0]}${"*".repeat(name.length - 2)}${name.slice(-1)}@${domain}`;
  };

  /**
   * resetAll: Limpia el estado completo para reiniciar cualquier flujo de acceso.
   */
  const resetAll = () => {
    setStep("login");
    setErrorMsg("");
    setLoading(false);
    setInputs(INPUTS_VACIOS);
  };

  /**
   * handleNumericInput: Sanitiza las entradas para permitir solo números (IDs, Teléfonos, PIN).
   */
  const handleNumericInput = (e, field, max) => {
    const val = e.target.value.replace(/\D/g, "");
    setInputs({ ...inputs, [field]: val.slice(0, max) });
    setErrorMsg("");
  };

  // --- 6. MANEJADORES DE ACCIONES (API CALLS) ---

  /**
   * handleLoginDirect: Proceso estándar de entrada con validación dual.
   */
  const handleLoginDirect = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await axios.post("/api/login-final", {
        username: inputs.username,
        password: inputs.password,
        turnstile_token: turnstileToken, // Se envía si existe
      });

      login(res.data);
    } catch (err) {
      const status = err.response?.status;
      const errorStr = err.response?.data?.error || "";
      console.error("Login falló:", status, errorStr || err.message);

      if (errorStr.includes("CAPTCHA")) {
        setErrorMsg(
          t(
            "login_err_captcha",
            "Seguridad activada: Por favor, resuelva el CAPTCHA inferior.",
          ),
        );
      } else if (errorStr === "CONGREGACION_INACTIVA") {
        setErrorMsg(
          t(
            "login_err_cong_inactiva",
            "Su congregación todavía no está habilitada. Consulte con los encargados.",
          ),
        );
      } else if (status === 401) {
        setErrorMsg(
          t(
            "login_err_credenciales",
            "El usuario y/o contraseña no es correcto.",
          ),
        );
      } else if (status === 403 || status === 429) {
        setErrorMsg(
          t(
            "login_err_intentos",
            "Demasiados intentos o acceso bloqueado. Espere un momento.",
          ),
        );
      } else if (status === 503) {
        setErrorMsg(
          t(
            "login_err_proteccion",
            "Servicio en protección temporal. Reintente en 30 segundos.",
          ),
        );
      } else {
        setErrorMsg(
          t("login_err_conexion", "No se pudo conectar con el servidor."),
        );
      }
    } finally {
      // El token del captcha es de un solo uso: lo reiniciamos siempre
      setTurnstileToken("");
      try {
        window.turnstile?.reset();
      } catch {
        // Si no hay widget activo, no pasa nada
      }
      setLoading(false);
    }
  };

  /**
   * startRecovery: Inicia el protocolo de recuperación enviando un PIN al correo.
   */
  const startRecovery = async (type) => {
    setLoading(true);
    setErrorMsg("");
    const metodo = inputs.telefono.length === 8 ? "phone" : "id_cong";
    try {
      // Si es pass, validamos usuario antes de seguir
      if (type === "pass") {
        await axios.post("/api/identify-user", { username: inputs.username });
      }

      const res = await axios.post("/api/recover-user-id", {
        metodo,
        persona_id: inputs.persona_id,
        numero_congregacion: inputs.numero_cong,
        telefono: inputs.telefono,
      });
      setTempEmail(res.data.email);
      setRecoveryType(type);
      await axios.post("/api/request-pin", {
        email: res.data.email,
        username: inputs.username || "Hermano",
        congregacion: inputs.numero_cong || "SISTEMA",
      });
      setStep("verify_pin");
    } catch {
      setErrorMsg(
        t(
          "login_err_no_existe",
          "Los datos ingresados no existen en el sistema.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  /**
   * handleVerifyCode: Valida que el PIN ingresado por el usuario coincida con el generado.
   */
  const handleVerifyCode = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      await axios.post("/api/verify-pin", { pin: inputs.pin });
      if (recoveryType === "user") {
        // Si recupera usuario, se envía el alias por correo
        await axios.post("/api/send-username-real", { email: tempEmail });
        setStep("success");
      } else {
        // Si recupera contraseña, habilita la vista de cambio de clave
        // (con los campos de clave vacíos)
        setInputs((prev) => ({ ...prev, password: "", confirmPass: "" }));
        setStep("new_pass");
      }
    } catch {
      setErrorMsg(t("login_err_pin", "PIN incorrecto o expirado."));
    } finally {
      setLoading(false);
    }
  };

  /**
   * handleFinalReset: Guarda la nueva contraseña tras la verificación de identidad.
   */
  const handleFinalReset = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      await axios.post("/api/reset-password", {
        username: inputs.username,
        new_password: inputs.password,
      });
      setStep("success");
    } catch {
      setErrorMsg(
        t("login_err_guardar_clave", "Error al guardar la contraseña."),
      );
    } finally {
      setLoading(false);
    }
  };

  // Fuerza de la clave nueva: un punto por cada criterio cumplido (0 a 4)
  const fuerza = [hasMin, hasUpper, hasNumber, hasSymbol].filter(Boolean).length;
  const NIVELES = [
    { texto: t("login_fuerza_vacia", "Escriba su clave"), color: "" },
    { texto: t("login_fuerza_1", "Débil"), color: "bg-jw-peligro" },
    { texto: t("login_fuerza_2", "Débil"), color: "bg-jw-peligro" },
    { texto: t("login_fuerza_3", "Media"), color: "bg-amber-500" },
    { texto: t("login_fuerza_4", "Fuerte"), color: "bg-green-600" },
  ];
  const nivel = inputs.password ? NIVELES[fuerza] : NIVELES[0];

  // Requisitos de la nueva clave (cada uno con ícono, no solo con color)
  const requisitos = [
    { ok: hasMin, texto: t("login_req_min", "Mínimo 8 caracteres") },
    { ok: hasUpper, texto: t("login_req_mayus", "Una mayúscula") },
    {
      ok: hasNumber && hasSymbol,
      texto: t("login_req_num_simbolo", "Un número y un símbolo (!@#$%^&*)"),
    },
  ];

  return (
    /**
     * MAQUETACIÓN VISUAL (MODAL SYSTEM):
     * fixed inset-0: cubre toda la pantalla con un fondo cristalizado (backdrop blur).
     * El contenedor se desplaza si la ventana no entra (pantallas bajas o
     * letra grande), en vez de cortar la parte de arriba.
     */
    <div className="fixed inset-0 z-[200] overflow-y-auto bg-jw-navy/40 backdrop-blur-3xl">
      <div className="flex min-h-full items-center justify-center p-4">
        <div
          ref={tarjetaRef}
          className="relative w-full max-w-[21.25rem] overflow-hidden rounded-hoja border border-jw-borde-suave bg-jw-card text-start text-jw-text-main shadow-hoja animate-in zoom-in duration-300"
        >
          {/* Cabecera institucional de seguridad (título centrado) */}
          <div className="border-b-4 border-jw-blue bg-jw-navy p-4 text-center text-jw-text-light">
            <Lock
              className="mx-auto mb-2 size-5 text-jw-accent"
              aria-hidden="true"
            />
            <h1 className="text-base font-medium uppercase leading-tight tracking-widest">
              {t("login_titulo", "Sistema de Gestión")}
            </h1>
          </div>

          <div className="p-5">
            {/* --- VISTA 1: LOGIN (ACCESO ESTÁNDAR) --- */}
            {step === "login" && (
              <form
                className="space-y-4 animate-in fade-in"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!loading) handleLoginDirect();
                }}
              >
                <CampoTexto
                  flotante
                  id="login-usuario"
                  label={t("login_usuario", "Usuario")}
                  placeholder={t("login_usuario_ph", "Su nombre de usuario")}
                  autoComplete="username"
                  value={inputs.username}
                  onChange={(e) =>
                    setInputs({ ...inputs, username: e.target.value })
                  }
                />
                <CampoClave
                  flotante
                  id="login-clave"
                  label={t("login_clave", "Contraseña")}
                  placeholder={t("login_clave_ph", "Su contraseña")}
                  autoComplete="current-password"
                  value={inputs.password}
                  onChange={(e) =>
                    setInputs({ ...inputs, password: e.target.value })
                  }
                />

                {errorMsg && <Aviso tono="error">{errorMsg}</Aviso>}

                {/* WIDGET DE CAPTCHA (Turnstile) */}
                <div className="cf-turnstile"></div>

                <Boton
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 uppercase tracking-widest"
                >
                  {loading
                    ? t("login_procesando", "Procesando…")
                    : t("login_entrar", "Entrar")}
                </Boton>

                {/* Enlaces de recuperación */}
                <div className="flex flex-col items-start gap-1 pt-1">
                  <button
                    type="button"
                    className={CLASE_ENLACE}
                    onClick={() => {
                      setErrorMsg("");
                      setRecoveryType("user");
                      setStep("identify");
                    }}
                  >
                    {t("login_olvido_usuario", "¿Olvidó su usuario?")}
                  </button>
                  <button
                    type="button"
                    className={CLASE_ENLACE}
                    onClick={() => {
                      setErrorMsg("");
                      setRecoveryType("pass");
                      setStep("identify");
                    }}
                  >
                    {t("login_olvido_clave", "¿Olvidó su contraseña?")}
                  </button>
                </div>
              </form>
            )}

            {/* --- VISTA 2: IDENTIFICACIÓN (VALIDACIÓN DE PERFIL) --- */}
            {step === "identify" && (
              <div className="space-y-4 animate-in slide-in-from-right-4">
                <TituloSeccion>
                  {t("login_identificacion", "Identificación de cuenta")}
                </TituloSeccion>

                {recoveryType === "pass" && (
                  <CampoTexto
                  flotante
                    id="login-rec-usuario"
                    label={t("login_su_usuario", "Su nombre de usuario")}
                    placeholder={t("login_usuario_ph", "Su nombre de usuario")}
                    autoComplete="username"
                    value={inputs.username}
                    onChange={(e) =>
                      setInputs({ ...inputs, username: e.target.value })
                    }
                  />
                )}

                <div className="space-y-4">
                  <div>
                    <CampoTexto
                  flotante
                      id="login-persona-id"
                      label={t("login_id_usuario", "ID de usuario")}
                      placeholder="000"
                      inputMode="numeric"
                      autoComplete="off"
                      value={inputs.persona_id}
                      onChange={(e) => handleNumericInput(e, "persona_id", 3)}
                    />
                  </div>
                  <div>
                    <CampoTexto
                  flotante
                      id="login-numero-cong"
                      label={t("login_num_cong", "N° de congregación")}
                      placeholder="0000"
                      inputMode="numeric"
                      autoComplete="off"
                      value={inputs.numero_cong}
                      onChange={(e) => handleNumericInput(e, "numero_cong", 4)}
                    />
                  </div>
                </div>

                {/* Bloque de ayuda institucional */}
                <div className="flex gap-2 rounded-control border border-jw-borde-suave bg-jw-fondo-campo p-3 text-xs text-jw-texto-suave">
                  <HelpCircle
                    className="mt-px size-4 shrink-0 text-jw-foco"
                    aria-hidden="true"
                  />
                  <p>
                    {t("login_ayuda_a", "Consulte al")}{" "}
                    <strong className="font-semibold text-jw-text-main">
                      {t(
                        "login_ayuda_b",
                        "Anciano Coordinador, Secretario o de Servicio",
                      )}
                    </strong>{" "}
                    {t("login_ayuda_c", "si no recuerda sus datos.")}
                  </p>
                </div>

                <CampoTexto
                  flotante
                  id="login-telefono"
                  label={t(
                    "login_o_telefono",
                    "Celular (últimos 8 números)",
                  )}
                  placeholder="00000000"
                  inputMode="numeric"
                  autoComplete="off"
                  value={inputs.telefono}
                  onChange={(e) => handleNumericInput(e, "telefono", 8)}
                />

                {errorMsg && <Aviso tono="error">{errorMsg}</Aviso>}

                <div className="flex flex-col gap-2 pt-1">
                  <Boton
                    onClick={() => startRecovery(recoveryType)}
                    disabled={!canSendPin || loading}
                    className="w-full uppercase tracking-widest"
                  >
                    {loading
                      ? t("login_procesando", "Procesando…")
                      : t("login_enviar_pin", "Enviar PIN")}
                  </Boton>
                  <Boton
                    variante="suave"
                    onClick={resetAll}
                    className="w-full"
                  >
                    {t("ui_cancelar", "Cancelar")}
                  </Boton>
                </div>
              </div>
            )}

            {/* --- VISTA 3: VERIFICACIÓN DE PIN (MFA LITE) --- */}
            {step === "verify_pin" && (
              <div className="space-y-4 animate-in zoom-in">
                <p className="text-sm text-jw-texto-suave">
                  {t("login_pin_enviado", "PIN enviado al correo:")}
                  <br />
                  <strong className="font-semibold text-jw-text-main">
                    {maskEmail(tempEmail)}
                  </strong>
                </p>

                <CampoTexto
                  flotante
                  id="login-pin"
                  label={t("login_pin", "Código PIN")}
                  placeholder="000000"
                  maxLength={6}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={inputs.pin}
                  onChange={(e) =>
                    setInputs({
                      ...inputs,
                      pin: e.target.value.replace(/\D/g, ""),
                    })
                  }
                />

                {errorMsg && <Aviso tono="error">{errorMsg}</Aviso>}

                <Boton
                  onClick={handleVerifyCode}
                  disabled={loading || inputs.pin.length < 6}
                  className="w-full uppercase tracking-widest"
                >
                  {loading
                    ? t("login_procesando", "Procesando…")
                    : t("login_verificar", "Verificar")}
                </Boton>

                <div className="flex gap-2">
                  <Boton
                    variante="suave"
                    onClick={resetAll}
                    className="min-w-0 flex-1"
                  >
                    {t("ui_cancelar", "Cancelar")}
                  </Boton>
                  <Boton
                    variante="suave"
                    icono={RefreshCcw}
                    onClick={() => startRecovery(recoveryType)}
                    disabled={loading}
                    className="min-w-0 flex-1"
                  >
                    {t("login_reenviar_pin", "Reenviar PIN")}
                  </Boton>
                </div>
              </div>
            )}

            {/* --- VISTA 4: ACTUALIZACIÓN DE SEGURIDAD (NUEVA CLAVE) --- */}
            {step === "new_pass" && (
              <div className="space-y-4 animate-in slide-in-from-right-4">
                <Aviso tono="ok">
                  {t("login_identidad_ok", "Identidad verificada")}
                </Aviso>

                <TituloSeccion>
                  {t("login_nueva_seguridad", "Nueva seguridad")}
                </TituloSeccion>

                <CampoClave
                  flotante
                  id="login-clave-nueva"
                  label={t("login_clave_nueva", "Clave nueva")}
                  placeholder={t("login_clave_nueva_ph", "Escriba su clave nueva")}
                  autoComplete="new-password"
                  value={inputs.password}
                  onChange={(e) =>
                    setInputs({ ...inputs, password: e.target.value })
                  }
                />
                <CampoClave
                  flotante
                  id="login-clave-confirmar"
                  label={t("login_clave_confirmar", "Confirmar clave")}
                  placeholder={t("login_clave_confirmar_ph", "Repita la clave")}
                  autoComplete="new-password"
                  value={inputs.confirmPass}
                  onChange={(e) =>
                    setInputs({ ...inputs, confirmPass: e.target.value })
                  }
                  error={
                    inputs.confirmPass !== "" && !passwordsMatch
                      ? t("login_no_coinciden", "Las claves no coinciden.")
                      : undefined
                  }
                />

                {/* Medidor de fuerza: 4 tramos + texto (no solo color) */}
                <div>
                  <div className="flex gap-1" aria-hidden="true">
                    {[1, 2, 3, 4].map((n) => (
                      <span
                        key={n}
                        className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                          inputs.password && fuerza >= n
                            ? nivel.color
                            : "bg-[color-mix(in_srgb,var(--color-jw-text-main)_18%,var(--color-jw-card))]"
                        }`}
                      />
                    ))}
                  </div>
                  <p
                    aria-live="polite"
                    className="mt-1 text-xs text-jw-texto-suave"
                  >
                    <strong className="font-semibold text-jw-text-main">
                      {t("login_fuerza", "Fuerza de la clave")}:
                    </strong>{" "}
                    {nivel.texto}
                  </p>
                </div>

                {/* Panel de requisitos de seguridad: ícono + texto, no solo color */}
                <ul className="space-y-1.5 rounded-control border border-jw-borde-suave bg-jw-fondo-campo p-3 text-xs">
                  {requisitos.map((r) => (
                    <li
                      key={r.texto}
                      className={`flex items-center gap-2 ${
                        r.ok
                          ? "font-semibold text-jw-text-main"
                          : "text-jw-texto-suave"
                      }`}
                    >
                      {r.ok ? (
                        <CheckCircle2
                          className="size-4 shrink-0 text-green-600"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="size-4 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>{r.texto}</span>
                      <span className="sr-only">
                        {r.ok
                          ? t("login_req_cumplido", "(cumplido)")
                          : t("login_req_pendiente", "(pendiente)")}
                      </span>
                    </li>
                  ))}
                </ul>

                {errorMsg && <Aviso tono="error">{errorMsg}</Aviso>}

                <div className="flex flex-col gap-2">
                  <Boton
                    onClick={handleFinalReset}
                    disabled={!canSavePassword || loading}
                    className="w-full uppercase tracking-widest"
                  >
                    {loading
                      ? t("login_procesando", "Procesando…")
                      : t("login_guardar_ingresar", "Guardar e ingresar")}
                  </Boton>
                  <Boton
                    variante="suave"
                    onClick={resetAll}
                    className="w-full"
                  >
                    {t("ui_cancelar", "Cancelar")}
                  </Boton>
                </div>
              </div>
            )}

            {/* --- VISTA 5: ÉXITO Y REDIRECCIÓN --- */}
            {step === "success" && (
              <SuccessView onFinish={resetAll} action={recoveryType} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * SuccessView: Sub-componente de finalización.
 * Implementa una cuenta regresiva visual para el redireccionamiento automático.
 */
function SuccessView({ onFinish, action }) {
  const { t } = useTranslation();
  const [count, setCount] = useState(4);
  useEffect(() => {
    const timer = setInterval(() => setCount((prev) => prev - 1), 1000);
    const redirect = setTimeout(onFinish, 4000);
    return () => {
      clearInterval(timer);
      clearTimeout(redirect);
    };
  }, [onFinish]);

  return (
    <div className="space-y-4 py-2 animate-in fade-in" role="status">
      <span className="mx-auto flex size-16 items-center justify-center rounded-full border border-green-600/50 bg-[color-mix(in_srgb,var(--color-jw-card)_80%,#16a34a)] text-green-600">
        <CheckCircle2 className="size-8" aria-hidden="true" />
      </span>
      <h2 className="text-center text-base font-semibold uppercase tracking-wide text-jw-text-main">
        {t("login_exito", "¡Operación exitosa!")}
      </h2>
      <p className="text-sm leading-relaxed text-jw-texto-suave">
        {action === "user"
          ? t(
              "login_exito_usuario",
              "Su nombre de usuario ha sido enviado al correo.",
            )
          : t(
              "login_exito_clave",
              "Su contraseña ha sido actualizada satisfactoriamente.",
            )}
      </p>
      <p className="text-sm text-jw-texto-suave">
        {t("login_regresando", "Regresando al inicio en")} {Math.max(count, 0)}…
      </p>
    </div>
  );
}

export default LoginPage;
