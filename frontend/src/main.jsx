/**
 * ARCHIVO: main.jsx
 * UBICACIÓN: src/main.jsx
 * DESCRIPCIÓN: Punto de entrada principal de la aplicación React (Frontend).
 * Se encarga de la inicialización del DOM virtual, la configuración global de 
 * peticiones HTTP (Axios), la hidratación de la seguridad (JWT) tras recargas 
 * y el montaje de los proveedores de contexto (Router, SEO y Estado Global).
 * 
 * COMPONENTES Y LIBRERÍAS CLAVE:
 * - Axios: Cliente HTTP configurado para persistencia de sesión.
 * - HelmetProvider: Gestión de metadatos dinámicos para SEO 2026.
 * - AppProvider: Manejo del estado global y Adaptive UI.
 * - BrowserRouter: Motor de navegación SPA (Single Page Application).
 *
 * CAMBIOS (2026-12-18): en el sitio publicado el navegador ya no llama directo
 * a Render: usa rutas relativas (/api/...) y Vercel las reenvía al backend
 * (regla en vercel.json). Así las cookies de sesión son del mismo sitio y no
 * las bloquean las ventanas de incógnito ni Safari.
 */

import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import axios from "axios"; 
import { HelmetProvider } from "react-helmet-async"; 
import App from "./App.jsx";
import { AppProvider } from "./context/AppContext";

import "./index.css";
import "./i18n"; 


// ==========================================================
// --- CONFIGURACIÓN ESTRATÉGICA DE RED (AXIOS) ---
// ==========================================================
const isLocal = window.location.hostname === "localhost";

// Local: directo al backend (mismo sitio, localhost).
// Publicado: vacío = mismo origen; Vercel reenvía /api/* a Render.
axios.defaults.baseURL = isLocal ? "http://localhost:8080" : "";

// Esta línea es la más importante. 
// Permite que Axios incluya las cookies en cada petición automáticamente.
// --- INTERCEPTOR PARA (REFRESCO AUTOMÁTICO) ---
axios.defaults.withCredentials = true; 
// Una sola renovación a la vez, aunque fallen varios pedidos juntos.
let renovando = null;
axios.interceptors.response.use(
  (response) => response, 
  async (error) => {
    const originalRequest = error.config;

    // Solo intentamos refrescar si el error es 401 Y NO es una petición de login o de refresco
    if (
      error.response?.status === 401 && 
      !originalRequest._retry &&
      originalRequest.url &&
      !originalRequest.url.includes("/api/refresh") && 
      !originalRequest.url.includes("/api/login-final")
    ) {
      originalRequest._retry = true;
      try {
        renovando ??= axios.post("/api/refresh").finally(() => {
          renovando = null;
        });
        await renovando;
        return axios(originalRequest);
      } catch (refreshError) {
        // Solo se sale si el servidor rechaza la sesión, no por una caída.
        if ([401, 403].includes(refreshError.response?.status)) {
          sessionStorage.removeItem("user_session");
          window.location.href = "/login";
        }
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

// ELIMINADO: Ya no hidratamos el Authorization Header porque usamos Cookies HttpOnly.
console.log("🚀 Conectado al servidor con Cookies Seguras:", axios.defaults.baseURL || "(mismo sitio)");


// ==========================================================
// --- MONTAJE Y RENDERIZADO DE LA APLICACIÓN ---
// ==========================================================

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <AppProvider>
          <App />
        </AppProvider>
      </BrowserRouter>
    </HelmetProvider>
  </React.StrictMode>,
);