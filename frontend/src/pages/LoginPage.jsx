/**
 * ARCHIVO: LoginPage.jsx
 * UBICACIÓN: frontend/src/pages/LoginPage.jsx
 * DESCRIPCIÓN: Pantalla de acceso al sistema (usuario y contraseña) con
 * CAPTCHA (Turnstile) y acceso a la activación de cuenta por código.
 *
 * CAMBIOS (18/12, servicio dormido):
 *  - En el plan gratis de Render el servidor se duerme sin uso. Al despertar,
 *    la infraestructura puede responder 502, 503 o 504 con el cuerpo VACÍO
 *    (el pedido nunca llega al backend). Antes eso se mostraba como "Servicio
 *    en protección temporal", que despistaba.
 *  - Ahora, si la respuesta es 502/503/504 SIN { error } en el cuerpo, se
 *    entiende que el servicio está iniciando: se muestra un aviso claro y se
 *    reintenta solo hasta 3 veces, cada 15 segundos. No suma intentos fallidos
 *    porque el pedido no llegó al backend.
 *  - Un 503 CON { error } (lo manda el backend: base o Redis caídos) no se
 *    reintenta solo: muestra el mensaje de servicio no disponible.
 *  - El CAPTCHA se reinicia solo al terminar todo el proceso, no entre
 *    reintentos (el pedido no llegó al backend, así que el token sigue vivo).
 *  - Claves nuevas de t(): login_err_iniciando, login_err_reintentando,
 *    login_err_no_disponible (no se reutiliza login_err_proteccion para que no
 *    la pise una traducción guardada). Al archivo en inglés le faltan.
 *
 * CAMBIOS (seguridad, 15/12):
 *  - Se quitaron las pantallas de recuperación de usuario y de contraseña
 *    (identificación, PIN, clave nueva y éxito). Llamaban a rutas que ahora
 *    están cerradas (503) o que exigen sesión. Si una persona no puede
 *    ingresar, un anciano le genera un código de activación (ver
 *    ActivationPage.jsx, ruta pública /activar).
 *  - Nuevo botón "Activar mi cuenta" (lleva a /activar), con el mismo estilo
 *    que los demás botones (lib/buttonStyles.js).
 *  - Mensajes de error separados según lo que responde el backend:
 *      401                    -> usuario o clave incorrectos (con ayuda)
 *      403 ACCESO_BLOQUEADO   -> un encargado bloqueó el acceso
 *      403 CONGREGACION_INACTIVA, 403 CAPTCHA
 *      429                    -> demasiados intentos
 *      otro 403               -> no se pudo completar el ingreso
 *      503 / sin respuesta
 *    Los textos nuevos usan claves nuevas de t() para que no los pise una
 *    traducción guardada con una clave vieja.
 *  - El error se borra apenas la persona vuelve a escribir.
 *  - El foco arranca en "Usuario".
 *
 * Se mantienen: etiquetas flotantes, sacudida suave de la ventana al fallar
 * (no se hace si la persona pidió "reducir movimiento"), el login como
 * <form> (Enter envía y los administradores de contraseñas lo reconocen), el
 * CAPTCHA de un solo uso y solo variables de tema (jw-*), tamaños en rem y
 * texto alineado al inicio (solo el título va centrado).
 */

import React, { useState, useContext, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { Lock } from "lucide-react";
import { AppContext } from "../context/AppContext";
import Aviso from "../components/ui/Aviso";
import Boton from "../components/ui/Boton";
import { CampoClave, CampoTexto } from "../components/ui/Campo";
import { CLASE_BASE, COLOR_TINTE, NO_PARTIR } from "../lib/buttonStyles";

const INPUTS_VACIOS = {
  username: "",
  password: "",
};

// Servicio dormido: cuántas veces se reintenta solo y cada cuánto.
const REINTENTOS_SERVICIO = 3;
const ESPERA_REINTENTO_MS = 15000;

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

/**
 * esServicioIniciando: la infraestructura (Render o Vercel) respondió 502, 503
 * o 504 sin cuerpo { error }. El pedido no llegó al backend: el servicio se
 * está despertando. Un 503 que trae { error } lo manda el backend: no cuenta.
 */
const esServicioIniciando = (err) => {
  const status = err.response?.status;
  if (status !== 502 && status !== 503 && status !== 504) return false;
  return !err.response?.data?.error;
};

function LoginPage() {
  const { t } = useTranslation();

  // --- 1. CONTEXTO Y REDIRECCIÓN ---
  const { login, user } = useContext(AppContext);

  // --- 2. ESTADOS ---
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [inputs, setInputs] = useState(INPUTS_VACIOS);

  // Para no tocar el estado si la persona sale de la pantalla en un reintento
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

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

  /**
   * --- CAPTCHA TURNSTILE (SEGURIDAD) ---
   * Registramos el script de Cloudflare y la función de retorno
   * para validar que el usuario es un humano antes de permitir el login.
   */
  const [turnstileToken, setTurnstileToken] = useState("");

  useEffect(() => {
    // Definimos la función de éxito de forma que React y Cloudflare la vean
    const handleSuccess = (token) => {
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
      // Limpiar el widget al salir de la página
      if (window.turnstile) {
        try {
          window.turnstile.remove();
        } catch {
          // Ignoramos el error si el widget ya no existe en el DOM
        }
      }
    };
  }, []);

  // Si ya hay sesión activa, redirigir al Dashboard de inmediato
  useEffect(() => {
    if (user) window.location.href = "/";
  }, [user]);

  /**
   * Captura de autocompletado: si el navegador inyecta credenciales guardadas
   * al cargar, las copiamos al estado para no obligar a escribir dos veces.
   */
  useEffect(() => {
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
  }, []);

  // --- 3. MENSAJES DE ERROR ---

  /**
   * mensajeDeError: convierte la respuesta del backend en un texto claro.
   * El bloqueo automático por intentos NO tiene mensaje propio: el backend lo
   * responde como una clave equivocada (401), a propósito.
   */
  const mensajeDeError = (err) => {
    const status = err.response?.status;
    const errorStr = err.response?.data?.error || "";

    if (errorStr.includes("CAPTCHA")) {
      return t(
        "login_err_captcha",
        "Seguridad activada: Por favor, resuelva el CAPTCHA inferior.",
      );
    }
    if (errorStr === "ACCESO_BLOQUEADO") {
      return t(
        "login_err_bloqueado",
        "Su acceso está bloqueado. Consulte con un anciano (coordinador, secretario o servicio).",
      );
    }
    if (errorStr === "CONGREGACION_INACTIVA") {
      return t(
        "login_err_cong_inactiva",
        "Su congregación todavía no está habilitada. Consulte con los encargados.",
      );
    }
    if (status === 401) {
      return t(
        "login_err_credenciales_ayuda",
        "El usuario y/o contraseña no es correcto. Si no puede ingresar, pida ayuda a un anciano.",
      );
    }
    if (status === 429) {
      return t(
        "login_err_espera",
        "Demasiados intentos. Espere unos minutos antes de volver a probar.",
      );
    }
    if (status === 403) {
      return t(
        "login_err_no_completado",
        "No se pudo completar el ingreso. Reintente o consulte con los encargados.",
      );
    }
    // Servicio dormido que no despertó después de los reintentos automáticos
    if (esServicioIniciando(err)) {
      return t(
        "login_err_iniciando",
        "El servicio está iniciando y todavía no responde. Espere un minuto y vuelva a intentar.",
      );
    }
    // 503 que manda el backend (base de datos o Redis sin respuesta)
    if (status === 503) {
      return t(
        "login_err_no_disponible",
        "El servicio no está disponible en este momento. Reintente en unos instantes.",
      );
    }
    return t("login_err_conexion", "No se pudo conectar con el servidor.");
  };

  // --- 4. ACCIONES ---

  /**
   * handleLoginDirect: entrada con usuario y contraseña. Si el servicio está
   * iniciando (ver esServicioIniciando) reintenta solo, avisando a la persona.
   */
  const handleLoginDirect = async () => {
    setLoading(true);
    setErrorMsg("");
    setInfoMsg("");
    try {
      for (let intento = 0; ; intento++) {
        try {
          const res = await axios.post("/api/login-final", {
            username: inputs.username,
            password: inputs.password,
            turnstile_token: turnstileToken, // Se envía si existe
          });
          login(res.data);
          return;
        } catch (err) {
          if (esServicioIniciando(err) && intento < REINTENTOS_SERVICIO) {
            if (montado.current) {
              setInfoMsg(
                t(
                  "login_err_reintentando",
                  "El servicio está iniciando. Reintentando automáticamente, espere unos segundos…",
                ),
              );
            }
            await esperar(ESPERA_REINTENTO_MS);
            if (!montado.current) return;
            continue;
          }
          console.error(
            "Login falló:",
            err.response?.status,
            err.response?.data?.error || err.message,
          );
          if (montado.current) {
            setInfoMsg("");
            setErrorMsg(mensajeDeError(err));
          }
          return;
        }
      }
    } finally {
      if (montado.current) {
        // El token del captcha es de un solo uso: lo reiniciamos al terminar
        setTurnstileToken("");
        try {
          window.turnstile?.reset();
        } catch {
          // Si no hay widget activo, no pasa nada
        }
        setLoading(false);
      }
    }
  };

  // Al escribir en cualquier campo se borra el error anterior
  const cambiarCampo = (campo) => (e) => {
    setInputs((prev) => ({ ...prev, [campo]: e.target.value }));
    if (errorMsg) setErrorMsg("");
  };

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
            <form
              className="space-y-4 animate-in fade-in"
              onSubmit={(e) => {
                e.preventDefault();
                if (!loading) handleLoginDirect();
              }}
            >
              <CampoTexto
                flotante
                autoFocus
                id="login-usuario"
                label={t("login_usuario", "Usuario")}
                placeholder={t("login_usuario_ph", "Su nombre de usuario")}
                autoComplete="username"
                value={inputs.username}
                onChange={cambiarCampo("username")}
              />
              <CampoClave
                flotante
                id="login-clave"
                label={t("login_clave", "Contraseña")}
                placeholder={t("login_clave_ph", "Su contraseña")}
                autoComplete="current-password"
                value={inputs.password}
                onChange={cambiarCampo("password")}
              />

              {errorMsg && <Aviso tono="error">{errorMsg}</Aviso>}
              {infoMsg && !errorMsg && <Aviso tono="aviso">{infoMsg}</Aviso>}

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
            </form>

            {/* Activación de cuenta con el código que da un anciano */}
            <div className="mt-6 space-y-3 border-t border-jw-borde-suave pt-4">
              <p className="text-sm text-jw-texto-suave">
                {t(
                  "login_activar_pregunta",
                  "¿Tiene un código de activación?",
                )}
              </p>
              <Link
                to="/activar"
                className={`${CLASE_BASE} ${NO_PARTIR} ${COLOR_TINTE} w-full`}
              >
                {t("login_activar", "Activar mi cuenta")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
