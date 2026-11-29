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
 */

import axios from "axios";
import React, {
  createContext,
  useState,
  useEffect,
  useCallback,
  useLayoutEffect,
  useMemo,
} from "react";
import { Helmet } from "react-helmet-async";
import { themePalettes, backgroundImagesMap } from "../config/themeConfig";
import { useParallax } from "../hooks/useParallax";
import { esOscuro, textoLegible } from "../lib/colores";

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
  const userTheme =
    userThemeGuardado === "default" ||
    Object.hasOwn(themePalettes, userThemeGuardado)
      ? userThemeGuardado
      : "default";

  // LÓGICA DE TIEMPO: Determina si es Mañana, Tarde o Noche
  const getCurrentTimeOfDay = useCallback(() => {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 12) return "manana";
    if (hour >= 12 && hour < 19) return "tarde";
    return "noche";
  }, []);

  const timeOfDay = getCurrentTimeOfDay();

  // CÁLCULO DEL TEMA ACTIVO (Optimizado con useMemo)
  const activeTheme = useMemo(() => {
    let currentThemeData;
    const currentGreeting = {
      manana: "Buenos días,",
      tarde: "Buenas tardes,",
      noche: "Buenas noches,",
    }[timeOfDay];

    if (userTheme === "default") {
      // Colores por defecto si el usuario no eligió un tema manual
      const defaults = {
        manana: {
          navy: "#33558b",
          blue: "#4a6da7",
          accent: "#8eb4f5",
          body: "#f0f4f8",
          card: "#ffffff",
          text_main: "#1a1a1a",
          text_light: "#ffffff",
          border: "#d1d1d1",
          effect: "none",
        },
        tarde: {
          navy: "#3e4a59",
          blue: "#5c6b7d",
          accent: "#a1b4c7",
          body: "#f5f7fa",
          card: "#ffffff",
          text_main: "#1a1a1a",
          text_light: "#ffffff",
          border: "#cfd8dc",
          effect: "none",
        },
        noche: {
          navy: "#1a335a",
          blue: "#214382",
          accent: "#4a6da7",
          body: "#f5f5f5",
          card: "#ffffff",
          text_main: "#1a1a1a",
          text_light: "#ffffff",
          border: "#d1d1d1",
          effect: "none",
        },
      };
      currentThemeData = defaults[timeOfDay];
    } else {
      const baseTheme = themePalettes[userTheme];
      currentThemeData = { ...baseTheme[timeOfDay], effect: baseTheme.effect };
    }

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

    return {
      ...currentThemeData,
      text_main,
      text_light,
      sobre_accent,
      esquema: esOscuro(currentThemeData.card) ? "dark" : "light",
      greeting: currentGreeting,
    };
  }, [userTheme, timeOfDay]);

  // EFECTO: Sincronización de Variables CSS con el DOM
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", activeTheme.effect);
    root.setAttribute("data-time", timeOfDay);
    root.style.colorScheme = activeTheme.esquema;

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
    ];
    props.forEach((p) => {
      const key = p.replace("-", "_");
      root.style.setProperty(`--color-jw-${p}`, activeTheme[key]);
    });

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
      await axios.post("/api/logout");
    } catch {
      console.error("Error al cerrar sesión en servidor");
    } finally {
      setUser(null);
      sessionStorage.removeItem("user_session");
      window.location.href = "/login";
    }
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
  const currentImages =
    backgroundImagesMap[activeTheme.effect]?.[timeOfDay] || null;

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
        permisos: hayUsuario ? permisos : PERMISOS_VACIOS,
        modulos: hayUsuario ? modulos : MODULOS_VACIOS,
        recargarModulos,
        activeTheme,
        userTheme,
        setUserTheme,
        fontSize,
        setFontSize,
      }}
    >
      {currentImages && (
        <Helmet>
          <link
            rel="preload"
            as="image"
            href={`/images/themes/${currentImages.movil}`}
            media="(max-width: 768px)"
            fetchpriority="high"
          />
          <link
            rel="preload"
            as="image"
            href={`/images/themes/${currentImages.pc}`}
            media="(min-width: 769px)"
            fetchpriority="high"
          />
        </Helmet>
      )}
      <div id="parallax-bg" ref={bgRef} />
      {children}
    </AppContext.Provider>
  );
}
