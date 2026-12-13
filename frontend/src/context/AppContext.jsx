/* eslint-disable react-refresh/only-export-components */
/**
 * ARCHIVO: AppContext.jsx
 * UBICACIÓN: frontend/src/context/AppContext.jsx
 * DESCRIPCIÓN: Proveedor de estado global optimizado.
 * Gestiona la identidad del usuario y las preferencias del sistema.
 *
 * FASE 2 del refactor de estilos (cambios respecto a la versión anterior):
 *  - Si el navegador guardó un tema que ya no existe, se vuelve a "default"
 *    en vez de romper la pantalla (idem con un tamaño de letra inválido).
 *  - Contraste automático: si el texto de un tema no se lee bien sobre sus
 *    fondos (WCAG), se corrige solo (ver lib/colores.js). Los umbrales están
 *    en MIN_CONTRASTE_TEXTO y MIN_CONTRASTE_ENCABEZADO.
 *  - Nuevo token --color-jw-sobre-accent (texto legible sobre el color de acento).
 *  - Se le avisa al navegador si el tema es claro u oscuro (color-scheme), para
 *    que listas desplegables, barras de scroll y teclado nativo combinen.
 *  - Lectura y escritura segura de localStorage (modo privado o bloqueado).
 *
 * P0 (solo desarrollo): simulador de horario para probar mañana, tarde y noche
 * sin esperar. Abrir el sitio con ?hora=manana, ?hora=tarde o ?hora=noche (se
 * recuerda hasta que se use ?hora=auto). En producción no hace nada: Vite quita
 * ese código al compilar (import.meta.env.DEV es falso).
 *
 * Aviso de horario simulado (solo desarrollo): mientras ?hora=... esté
 * activo (se recuerda en localStorage), una etiqueta fija abajo lo dice y
 * permite volver al horario real con un clic. Así no se confunde con un error
 * de los temas cuando el fondo no cambia de horario. No existe en producción.
 *
 * T3 (preferencias por cuenta): tema, tamaño de letra e idioma se guardan en la
 * cuenta (GET y PUT /api/me/preferencias) y rigen en todos los dispositivos.
 * Al iniciar sesión se aplican las de la cuenta (si difieren con las del
 * navegador, manda la cuenta); lo que la cuenta todavía no tiene se sube desde
 * el navegador. Cada cambio se guarda con una pausa corta. localStorage sigue
 * como caché y para el login (sin cuenta). Si el servidor no responde, la
 * pantalla funciona igual con lo guardado en el navegador.
 *
 * T1 (controles): tres tokens nuevos, calculados en lib/controles.js:
 * --color-jw-campo-fondo (fondo casi blanco con tinte del acento),
 * --color-jw-campo-texto (texto oscuro sobre ese fondo) y
 * --color-jw-borde-control (borde de botones y campos, 3:1 o más contra la
 * tarjeta). Los usan Campo, Boton, el login y las páginas con campos propios.
 *
 * PASO 4: nuevo token --color-jw-peligro (rojo legible sobre la tarjeta de
 * cada tema; lo usan Boton, Campo y el menú de perfil).
 *
 * PASO 3: los temas salen del registro único (config/themeConfig.js).
 *  - Ya no hay paletas ni mapas de imágenes repetidos en este archivo.
 *  - Las imágenes, el color de base y el filtro del fondo se pasan al CSS por
 *    variables (--tema-bg-pc, --tema-bg-movil, --tema-fondo-base,
 *    --tema-filtro, --tema-opacidad): index.css ya no tiene una regla por tema.
 *  - Las variables de tema se aplican con useLayoutEffect, antes de dibujar la
 *    pantalla, para que no se vea un destello con los colores del tema anterior.
 */

import axios from "axios";
import React, {
  createContext,
  useState,
  useEffect,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import {
  TEMA_POR_DEFECTO,
  resolverTema,
  temaPorId,
} from "../config/themeConfig";
import { useParallax } from "../hooks/useParallax";
import { esOscuro, primerColorLegible, textoLegible } from "../lib/colores";
import { TEXTO_CAMPO, bordeControl, fondoCampo } from "../lib/controles";

export const AppContext = createContext();

// Permisos del usuario según el servidor (GET /api/me). Solo sirven para
// mostrar u ocultar pantallas: la seguridad real la decide el backend.
const PERMISOS_VACIOS = {
  rol_app: null,
  es_superadmin: false,
  es_encargado_general: false,
  cargado: false,
};

const MODULOS_VACIOS = [];

// --- CONTRASTE MÍNIMO (WCAG) ---
// Texto de lectura (párrafos, rótulos, botones) sobre tarjeta y fondo: 4,5.
const MIN_CONTRASTE_TEXTO = 4.5;
// Texto claro sobre el color del encabezado/menú (títulos grandes en negrita
// e íconos): 3. Subirlo a 4,5 corrige más temas, pero cambia más su aspecto.
const MIN_CONTRASTE_ENCABEZADO = 3;

// Rojo de errores y acciones peligrosas: se prueba primero el rojo normal y,
// si no se lee sobre la tarjeta del tema, un rojo más oscuro o más claro.
const ROJO_PELIGRO = "#dc2626";
const ROJOS_ALTERNATIVOS = [
  "#b91c1c",
  "#991b1b",
  "#f87171",
  "#fca5a5",
  "#fecaca",
];

const TAMANOS_VALIDOS = ["small", "normal", "large", "extra"];

// localStorage puede fallar (modo privado, bloqueado por el navegador):
// la pantalla nunca debe romperse por eso.
const leerLocal = (clave, porDefecto) => {
  try {
    return localStorage.getItem(clave) || porDefecto;
  } catch {
    return porDefecto;
  }
};

const guardarLocal = (clave, valor) => {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    /* sin almacenamiento: la preferencia vale solo para esta visita */
  }
};

// --- SIMULADOR DE HORARIO (solo desarrollo) ---
// ?hora=manana | tarde | noche fuerza el horario; ?hora=auto lo vuelve a la
// hora real. Se guarda en localStorage para que siga al navegar por la app.
const HORARIOS_SIMULABLES = ["manana", "tarde", "noche"];
const CLAVE_HORA_SIMULADA = "dev_hora_simulada";

const leerHorarioSimulado = () => {
  if (!import.meta.env.DEV) return null;
  try {
    const pedido = new URLSearchParams(window.location.search).get("hora");
    if (pedido === "auto") {
      localStorage.removeItem(CLAVE_HORA_SIMULADA);
      return null;
    }
    if (HORARIOS_SIMULABLES.includes(pedido)) {
      localStorage.setItem(CLAVE_HORA_SIMULADA, pedido);
      return pedido;
    }
    const guardado = localStorage.getItem(CLAVE_HORA_SIMULADA);
    return HORARIOS_SIMULABLES.includes(guardado) ? guardado : null;
  } catch {
    return null;
  }
};

// Escribe una variable CSS en <html>; sin valor (null, undefined o "") la quita.
const fijarVariable = (root, nombre, valor) => {
  if (valor === null || valor === undefined || valor === "") {
    root.style.removeProperty(nombre);
  } else {
    root.style.setProperty(nombre, String(valor));
  }
};

export function AppProvider({ children }) {
  // MOTOR DE ANIMACIÓN: Recuperamos la referencia del motor Parallax
  const bgRef = useParallax();

  // --- ESTADO DEL USUARIO Y SESIÓN ---
  const [user, setUser] = useState(() => {
    const saved = sessionStorage.getItem("user_session");
    return saved ? JSON.parse(saved) : null;
  });

  // --- PERMISOS (solo en memoria, nunca en sessionStorage) ---
  const [permisos, setPermisos] = useState(PERMISOS_VACIOS);
  const [circuito, setCircuito] = useState(null);
  const hayUsuario = !!user;

  // Si la sesión se cerró desde otro dispositivo, este se entera al volver a la
  // pestaña o, a lo sumo, en 1 minuto. Ante un 401, main.jsx lleva al login.
  useEffect(() => {
    if (!hayUsuario) return;
    const comprobar = () => {
      if (document.visibilityState === "visible") {
        axios.get("/api/me").catch(() => {});
      }
    };
    const reloj = setInterval(comprobar, 60_000);
    document.addEventListener("visibilitychange", comprobar);
    return () => {
      clearInterval(reloj);
      document.removeEventListener("visibilitychange", comprobar);
    };
  }, [hayUsuario]);

  // Cada vez que hay sesión (login o recarga con F5) se pregunta al servidor.
  useEffect(() => {
    if (!hayUsuario) return;
    let cancelado = false;

    axios
      .get("/api/me")
      .then(({ data }) => {
        if (cancelado) return;
        setPermisos({
          rol_app: data.rol_app ?? null,
          es_superadmin: data.es_superadmin === true,
          es_encargado_general: data.es_encargado_general === true,
          cargado: true,
        });
        setCircuito(data.circuito ?? null);
      })
      .catch(() => {
        // Ante cualquier error se queda sin permisos especiales (lo más seguro).
        if (!cancelado) {
          setPermisos({ ...PERMISOS_VACIOS, cargado: true });
          setCircuito(null);
        }
      });

    return () => {
      cancelado = true;
    };
  }, [hayUsuario]);

  // --- MÓDULOS DEL USUARIO (GET /api/mis-modulos) ---
  const [modulos, setModulos] = useState(MODULOS_VACIOS);
  const [modulosVersion, setModulosVersion] = useState(0);

  // Para que otras pantallas (el panel de superadmin) puedan refrescar el menú.
  const recargarModulos = useCallback(
    () => setModulosVersion((v) => v + 1),
    [],
  );

  useEffect(() => {
    if (!hayUsuario) return;
    let cancelado = false;

    axios
      .get("/api/mis-modulos")
      .then(({ data }) => {
        if (!cancelado) {
          setModulos(
            Array.isArray(data.modulos) ? data.modulos : MODULOS_VACIOS,
          );
        }
      })
      .catch(() => {
        if (!cancelado) setModulos(MODULOS_VACIOS);
      });

    return () => {
      cancelado = true;
    };
  }, [hayUsuario, modulosVersion]);

  // --- ACCESIBILIDAD Y TEMAS ---
  const [fontSizeGuardado, setFontSize] = useState(() =>
    leerLocal("app_font_size", "normal"),
  );
  const [userThemeGuardado, setUserTheme] = useState(() =>
    leerLocal("app_theme", "default"),
  );
  const [, setTick] = useState(0); // Disparador para actualizar la hora del día

  // Guardas: un valor desconocido (tema quitado, dato viejo o alterado) vuelve
  // al valor por defecto en vez de romper la aplicación.
  const fontSize = TAMANOS_VALIDOS.includes(fontSizeGuardado)
    ? fontSizeGuardado
    : "normal";
  const userTheme = temaPorId(userThemeGuardado)
    ? userThemeGuardado
    : TEMA_POR_DEFECTO;

  // --- PREFERENCIAS POR CUENTA (T3) ---
  // La cuenta guarda tema, tamaño de letra e idioma. Al entrar se aplican las de
  // la cuenta UNA sola vez por sesión; lo que la cuenta no tiene todavía se sube
  // desde este navegador. Si la persona cambia algo mientras las preferencias
  // están cargando, lo que eligió ella gana sobre lo que dice la cuenta.
  const { i18n } = useTranslation();
  const idiomaActual = i18n.language || "";
  const [preferencias, setPreferencias] = useState(null);
  const [prefsListas, setPrefsListas] = useState(false);

  const VACIAS = { tema: null, tamano_fuente: null, idioma: null };
  // Lo último que se sabe guardado en la cuenta (para no volver a mandarlo).
  const sincronizado = useRef({ ...VACIAS });
  // Lo que hay en pantalla ahora (lo leen los efectos sin depender de ello).
  const enPantalla = useRef({ ...VACIAS });
  // true cuando ya se aplicó la cuenta en esta sesión (no se vuelve a aplicar).
  const cuentaAplicada = useRef(false);
  const i18nRef = useRef(i18n);
  useEffect(() => {
    enPantalla.current = {
      tema: userTheme,
      tamano_fuente: fontSize,
      idioma: idiomaActual,
    };
    i18nRef.current = i18n;
  });

  // Para pantallas que guarden más preferencias (por ejemplo, notificaciones).
  const guardarPreferencias = useCallback(async (parcial) => {
    const { data } = await axios.put("/api/me/preferencias", parcial);
    setPreferencias(data);
    return data;
  }, []);

  // Carga inicial: una vez por sesión (login o recarga con F5).
  useEffect(() => {
    if (!hayUsuario || cuentaAplicada.current) return;
    let cancelado = false;
    const alIniciar = { ...enPantalla.current };

    axios
      .get("/api/me/preferencias")
      .then(({ data }) => {
        if (cancelado || cuentaAplicada.current) return;
        const ahora = enPantalla.current;
        const aplicar = { ...ahora };
        const subir = {};

        // ¿La persona lo cambió mientras se cargaba? (Un valor vacío al iniciar
        // es "todavía no se sabía", por ejemplo el idioma antes de arrancar i18n.)
        const cambioEnCarga = (clave) =>
          !!alIniciar[clave] && ahora[clave] !== alIniciar[clave];

        const resolver = (clave, esValido) => {
          const cuenta = data[clave];
          const local = ahora[clave];
          if (cambioEnCarga(clave)) {
            if (local) subir[clave] = local; // lo que eligió ella gana
            return;
          }
          if (cuenta) {
            if (esValido(cuenta)) aplicar[clave] = cuenta; // manda la cuenta
          } else if (local) {
            subir[clave] = local; // la cuenta no tenía nada: se sube el del navegador
          }
        };
        resolver("tema", (v) => !!temaPorId(v));
        resolver("tamano_fuente", (v) => TAMANOS_VALIDOS.includes(v));
        resolver("idioma", () => true);

        if (import.meta.env.DEV) {
          console.info("[preferencias] cuenta:", data, "| pantalla:", ahora, "| se aplica:", aplicar, "| se sube:", subir);
        }

        cuentaAplicada.current = true;
        sincronizado.current = { ...aplicar };
        if (aplicar.tema !== ahora.tema) setUserTheme(aplicar.tema);
        if (aplicar.tamano_fuente !== ahora.tamano_fuente) {
          setFontSize(aplicar.tamano_fuente);
        }
        if (aplicar.idioma && aplicar.idioma !== ahora.idioma) {
          i18nRef.current.changeLanguage(aplicar.idioma)?.catch(() => {});
        }

        setPreferencias(data);
        setPrefsListas(true);

        if (Object.keys(subir).length > 0) {
          axios
            .put("/api/me/preferencias", subir)
            .then((resp) => {
              if (!cancelado) setPreferencias(resp.data);
            })
            .catch(() => {
              /* se reintenta con el próximo cambio */
            });
        }
      })
      .catch(() => {
        // Sin respuesta del servidor: se sigue con lo del navegador y NO se
        // guarda nada en la cuenta (así no se pisa con valores de otro equipo).
      });

    return () => {
      cancelado = true;
    };
  }, [hayUsuario, setUserTheme, setFontSize]);

  // Al cerrar sesión se olvida lo aplicado: el próximo inicio de sesión vuelve
  // a cargar las preferencias de su cuenta.
  useEffect(() => {
    if (hayUsuario) return;
    cuentaAplicada.current = false;
    sincronizado.current = { tema: null, tamano_fuente: null, idioma: null };
    setPrefsListas(false);
  }, [hayUsuario]);

  // Cada cambio de tema, tamaño o idioma se guarda en la cuenta (con una pausa
  // de casi un segundo, para no mandar un pedido por cada toque).
  useEffect(() => {
    if (!hayUsuario || !prefsListas || !cuentaAplicada.current || !idiomaActual) return;

    const ahora = {
      tema: userTheme,
      tamano_fuente: fontSize,
      idioma: idiomaActual,
    };
    const cambios = {};
    Object.keys(ahora).forEach((clave) => {
      if (ahora[clave] !== sincronizado.current[clave]) {
        cambios[clave] = ahora[clave];
      }
    });
    if (Object.keys(cambios).length === 0) return;

    const espera = setTimeout(() => {
      if (import.meta.env.DEV) console.info("[preferencias] se guarda:", cambios);
      axios
        .put("/api/me/preferencias", cambios)
        .then(() => {
          sincronizado.current = { ...sincronizado.current, ...cambios };
        })
        .catch(() => {
          /* queda en el navegador; se reintenta con el próximo cambio */
        });
    }, 800);

    return () => clearTimeout(espera);
  }, [hayUsuario, prefsListas, userTheme, fontSize, idiomaActual]);

  // LÓGICA DE TIEMPO: Determina si es Mañana, Tarde o Noche
  const getCurrentTimeOfDay = useCallback(() => {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 12) return "manana";
    if (hour >= 12 && hour < 19) return "tarde";
    return "noche";
  }, []);

  // Solo en desarrollo puede venir forzado (?hora=...); en producción es null.
  const [horarioSimulado] = useState(leerHorarioSimulado);
  const timeOfDay = horarioSimulado ?? getCurrentTimeOfDay();

  // CÁLCULO DEL TEMA ACTIVO (Optimizado con useMemo)
  const activeTheme = useMemo(() => {
    const tema = resolverTema(userTheme);
    const currentThemeData = { ...tema.paleta[timeOfDay], effect: tema.efecto };
    const currentGreeting = {
      manana: "Buenos días,",
      tarde: "Buenas tardes,",
      noche: "Buenas noches,",
    }[timeOfDay];

    // CONTRASTE AUTOMÁTICO: solo cambia un color si no se lee bien.
    const text_main = textoLegible(
      currentThemeData.text_main,
      [currentThemeData.card, currentThemeData.body],
      MIN_CONTRASTE_TEXTO,
    );
    const text_light = textoLegible(
      currentThemeData.text_light,
      [currentThemeData.navy],
      MIN_CONTRASTE_ENCABEZADO,
    );
    const sobre_accent = textoLegible(
      currentThemeData.text_light,
      [currentThemeData.accent],
      MIN_CONTRASTE_TEXTO,
    );

    const peligro = primerColorLegible(
      ROJO_PELIGRO,
      [currentThemeData.card],
      ROJOS_ALTERNATIVOS,
      MIN_CONTRASTE_TEXTO,
    );

    // CONTROLES (T1): campo claro con tinte del tema y borde bien visible.
    const campo_fondo = fondoCampo(currentThemeData.accent);
    const campo_texto = TEXTO_CAMPO;
    const borde_control = bordeControl(text_main, currentThemeData.card);

    return {
      ...currentThemeData,
      peligro,
      campo_fondo,
      campo_texto,
      borde_control,
      text_main,
      text_light,
      sobre_accent,
      esquema: esOscuro(currentThemeData.card) ? "dark" : "light",
      imagenes: tema.imagenes?.[timeOfDay] ?? null,
      fondo: tema.fondo,
      resplandor: tema.resplandor,
      greeting: currentGreeting,
    };
  }, [userTheme, timeOfDay]);

  // EFECTO: Sincronización de Variables CSS con el DOM
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", activeTheme.effect);
    root.setAttribute("data-time", timeOfDay);
    root.style.colorScheme = activeTheme.esquema;

    // Resplandor del encabezado de los menús (solo algunos temas)
    if (activeTheme.resplandor) root.setAttribute("data-resplandor", "");
    else root.removeAttribute("data-resplandor");

    const props = [
      "navy",
      "blue",
      "accent",
      "body",
      "card",
      "text-main",
      "text-light",
      "border",
      "sobre-accent",
      "peligro",
      "campo-fondo",
      "campo-texto",
      "borde-control",
    ];
    props.forEach((p) => {
      const key = p.replace("-", "_");
      root.style.setProperty(`--color-jw-${p}`, activeTheme[key]);
    });

    // Fondo con foto: variables que lee index.css (sin valor = el CSS usa
    // sus valores comunes).
    const { imagenes, fondo } = activeTheme;
    fijarVariable(root, "--tema-bg-pc", imagenes && `url("${imagenes.pc}")`);
    fijarVariable(root, "--tema-bg-movil", imagenes && `url("${imagenes.movil}")`);
    fijarVariable(root, "--tema-fondo-base", fondo?.base);
    fijarVariable(root, "--tema-filtro", fondo?.filtro);
    fijarVariable(root, "--tema-opacidad", fondo?.opacidad);

    guardarLocal("app_theme", userTheme);
  }, [userTheme, activeTheme, timeOfDay]);

  // EFECTO: Gestión de tamaño de fuente
  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-font-size", fontSize);
    guardarLocal("app_font_size", fontSize);
  }, [fontSize]);

  // Bucle de actualización de reloj cada minuto
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  // --- LÓGICA DE AUTENTICACIÓN ---
  const logout = useCallback(async () => {
    try {
      // Le avisamos al backend que borre la cookie
      await axios.post("/api/refresh/logout");
    } catch {
      console.error("Error al cerrar sesión en servidor");
    } finally {
      setUser(null);
      sessionStorage.removeItem("user_session");
      window.location.href = "/login";
    }
  }, []);

  // Cierra la sesión en todos los dispositivos. Si falla, avisa a quien llama.
  const logoutTodos = useCallback(async () => {
    await axios.post("/api/logout-all");
    setUser(null);
    sessionStorage.removeItem("user_session");
    window.location.href = "/login";
  }, []);

  const login = (newData) => {
    setUser((prev) => {
      // Lógica Inteligente:
      // 1. Si newData tiene una propiedad 'user' (viene del login-final), usamos esa.
      // 2. Si no, es una actualización parcial (como cambiar la foto), así que mezclamos lo viejo con lo nuevo.
      const updatedUser = newData.user ? newData.user : { ...prev, ...newData };

      // Guardamos en sessionStorage para persistencia tras F5
      sessionStorage.setItem("user_session", JSON.stringify(updatedUser));
      return updatedUser;
    });
  };
  // SEO 2026: Imágenes activas para pre-carga
  const currentImages = activeTheme.imagenes;

  // El circuito viene siempre fresco de /api/me; no se guarda en sessionStorage.
  const userConCircuito = useMemo(
    () =>
      user ? { ...user, circuito: circuito ?? user.circuito ?? null } : null,
    [user, circuito],
  );

  return (
    <AppContext.Provider
      value={{
        user: userConCircuito,
        login,
        logout,
        logoutTodos,
        permisos: hayUsuario ? permisos : PERMISOS_VACIOS,
        modulos: hayUsuario ? modulos : MODULOS_VACIOS,
        recargarModulos,
        activeTheme,
        userTheme,
        setUserTheme,
        fontSize,
        setFontSize,
        preferencias,
        guardarPreferencias,
      }}
    >
      {currentImages && (
        <Helmet>
          <link
            rel="preload"
            as="image"
            href={currentImages.movil}
            media="(orientation: portrait)"
            fetchpriority="high"
          />
          <link
            rel="preload"
            as="image"
            href={currentImages.pc}
            media="(orientation: landscape)"
            fetchpriority="high"
          />
        </Helmet>
      )}
      <div id="parallax-bg" ref={bgRef} />
      {import.meta.env.DEV && horarioSimulado && (
        <button
          type="button"
          onClick={() => {
            window.location.href = `${window.location.pathname}?hora=auto`;
          }}
          className="fixed bottom-2 end-2 z-[9999] rounded-full border border-black/40 bg-yellow-300 px-3 py-1.5 text-xs font-semibold text-black shadow-lg"
        >
          DEV · horario simulado: {horarioSimulado} · clic para volver al real
        </button>
      )}
      {children}
    </AppContext.Provider>
  );
}
