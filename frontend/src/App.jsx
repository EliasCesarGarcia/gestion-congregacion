/**
 * ARCHIVO: App.jsx
 * UBICACIÓN: frontend/src/App.jsx
 * DESCRIPCIÓN: Componente raíz y orquestador principal de la aplicación.
 * Define la estructura global del layout (Navbar, Main, Footer) y gestiona
 * el sistema de enrutamiento declarativo mediante React Router.
 *
 * FUNCIONALIDADES CLAVE:
 * - Control de navegación y arquitectura Single Page Application (SPA).
 * - Implementación de Middleware de seguridad mediante el componente "RutaProtegida".
 * - Maquetación adaptativa y control de desbordamiento (Overflow).
 */

import React, { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { Helmet } from "react-helmet-async";

// --- IMPORTACIÓN DE COMPONENTES DE ESTRUCTURA (LAYOUT) ---
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import RutaProtegida from "./components/RutaProtegida"; // Wrapper de seguridad para sesiones activas

// --- IMPORTACIÓN DE COMPONENTES DE PÁGINA (VISTAS) ---
import LoginPage from "./pages/LoginPage"; // Acceso al sistema
import PublicacionesPage from "./pages/PublicacionesPage"; // Gestión de contenidos
import HomePage from "./pages/HomePage"; // Tablero principal / Inicio
import ProfilePage from "./pages/ProfilePage"; // Administración de perfil de usuario
import SecurityTipsPage from "./pages/SecurityTipsPage"; // Centro de seguridad digital
import ContactoPage from "./pages/ContactoPage"; // Ayuda y soporte institucional
import ConfiguracionPage from "./pages/ConfiguracionPage"; // Preferencias y accesibilidad (CEO 2026)
import AdminModulosPage from "./pages/AdminModulosPage"; // Panel de superadmin: módulos
import AdminEncargadosPage from "./pages/AdminEncargadosPage"; // Departamentos: encargados y auxiliares
import PersonasPage from "./pages/PersonasPage"; // Módulo de personas (encargados generales y superadmin)
import FichaPersonaPage from "./pages/FichaPersonaPage"; // Ficha de una persona
import AccessHistoryPage from "./pages/AccessHistoryPage"; // Historial de bloqueos
import ActivationPage from "./pages/ActivationPage"; // Activación por código
import AdminMotivosPage from "./pages/AdminMotivosPage"; // Panel de superadmin: motivos de puestos
import AdminCongregacionesPage from "./pages/AdminCongregacionesPage"; // Panel de superadmin: congregaciones
import NuevaPersonaPage from "./pages/NuevaPersonaPage"; // Alta de persona
import EditarPersonaPage from "./pages/EditarPersonaPage"; // Edición de persona
import GruposPage from "./pages/GruposPage"; // Grupos de la congregación
import CargosPage from "./pages/CargosPage"; // Cargos de la congregación (solo superadmin)
import MotivosCatalogoPage from "./pages/MotivosCatalogoPage"; // Panel de superadmin: motivos de personas y cargos
import SitioAdminPage from "./pages/SitioAdminPage"; // Panel de superadmin: entrada a la administración del sitio
import SuperAdminsPage from "./pages/SuperAdminsPage"; // Panel de superadmin: superadministradores
import SuperAdminsHistoryPage from "./pages/SuperAdminsHistoryPage"; // Panel de superadmin: historial de superadministradores
import MigasAdmin from "./components/MigasAdmin"; // Ruta de migas de administración y gestión de personas
import ScrollArriba from "./components/ScrollArriba"; // Cada pantalla nueva empieza desde arriba

function App() {
  // --- MOTOR PARALLAX LIMITADO (Suave, Inteligente y a prueba de fallos) ---
  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          // 1. Calculamos el largo total de la página vs la pantalla
          const docHeight = document.documentElement.scrollHeight;
          const winHeight = window.innerHeight;
          const maxScroll = docHeight - winHeight;

          // 2. Porcentaje exacto (con límites estrictos entre 0 y 1 para no fallar)
          let scrollPercent = 0;
          if (maxScroll > 0) {
            scrollPercent = window.scrollY / maxScroll;
            scrollPercent = Math.max(0, Math.min(1, scrollPercent));
          }

          // 3. Inyectamos los valores al CSS en tiempo real
          document.documentElement.style.setProperty(
            "--parallax-y",
            `-${scrollPercent * 20}vh`,
          );
          document.documentElement.style.setProperty(
            "--depth-op",
            scrollPercent * 0.85,
          );

          ticking = false;
        });
        ticking = true;
      }
    };

    // Escuchamos el scroll y también cuando se cambia el tamaño de la ventana
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);

    // Forzamos un cálculo inicial tras medio segundo para que React termine de pintar todo
    setTimeout(handleScroll, 100);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  return (
    /**
     * CONTENEDOR PRINCIPAL:
     * min-h-screen: Garantiza que el Footer se empuje al final si hay poco contenido.
     * bg-jw-body: Aplica el color de fondo institucional definido en Tailwind.
     * flex-col: Permite que el 'main' crezca y ocupe el espacio sobrante.
     */

    <div className="min-h-screen text-jw-text-main flex flex-col transition-colors duration-700">
      {/* BARRA DE NAVEGACIÓN: Posicionamiento fijo gestionado internamente */}
      <Navbar />

      {/*
    //ÁREA DE CONTENIDO DINÁMICO:
    //pt-16: Compensación de altura por el Navbar fijo (h-16).
    //flex-grow: Fuerza a este contenedor a ocupar todo el espacio entre Navbar y Footer.
    */}
      <main className="flex-grow w-full pt-16">
        {/* Cada pantalla nueva empieza desde arriba */}
        <ScrollArriba />

        {/* Migas de administración y de "Gestión de personas" */}
        <MigasAdmin />

        <Routes>
          {/* RUTA PÚBLICA: activación de cuenta por código */}
          <Route
            path="/activar"
            element={
              <>
                <Helmet>
                  <title>Activar mi cuenta | Gestión Local</title>
                </Helmet>
                <ActivationPage />
              </>
            }
          />

          {/* RUTA PÚBLICA: Acceso libre para autenticación */}
          <Route
            path="/login"
            element={
              <>
                <Helmet>
                  <title>Acceso al Sistema | Gestión Local Premium</title>
                  <meta
                    name="description"
                    content="Inicie sesión de forma segura para acceder a la gestión de su congregación."
                  />
                </Helmet>
                <LoginPage />
              </>
            }
          />

          {/* 
              BLOQUE DE RUTAS PROTEGIDAS:
              Cada vista está envuelta en <RutaProtegida>. 
              Este componente verifica si el usuario tiene una sesión activa en AppContext 
              antes de permitir el renderizado de la página.
          */}

          {/* Inicio / Dashboard */}
          <Route
            path="/"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Panel de Control | Gestión Local</title>
                  <meta
                    name="description"
                    content="Tablero principal de gestión y anuncios de la congregación."
                  />
                </Helmet>
                <HomePage />
              </RutaProtegida>
            }
          />

          {/* Módulo de Publicaciones Teocráticas */}
          <Route
            path="/publicaciones"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>
                    Catálogo de Publicaciones | Literatura Teocrática
                  </title>
                  <meta
                    name="description"
                    content="Explore y solicite las últimas publicaciones y revistas disponibles."
                  />
                </Helmet>
                <PublicacionesPage />
              </RutaProtegida>
            }
          />

          {/* Administración de Cuenta y Datos Personales */}
          <Route
            path="/perfil"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Mi Perfil | Configuración de Usuario</title>
                  <meta
                    name="description"
                    content="Administre sus datos personales, seguridad y preferencias de cuenta."
                  />
                </Helmet>
                <ProfilePage />
              </RutaProtegida>
            }
          />

          {/* Guía de Seguridad y Buenas Prácticas Digitales */}
          <Route
            path="/seguridad-tips"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Centro de Seguridad Digital | Buenas Prácticas</title>
                  <meta
                    name="description"
                    content="Aprenda a proteger su información personal con nuestras guías de blindaje digital."
                  />
                </Helmet>
                <SecurityTipsPage />
              </RutaProtegida>
            }
          />

          {/* Centro de Ayuda y Contacto con Ancianos */}
          <Route
            path="/contacto"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Ayuda y Soporte | Contacto Institucional</title>
                  <meta
                    name="description"
                    content="Póngase en contacto con los responsables para dudas o asistencia técnica."
                  />
                </Helmet>
                <ContactoPage />
              </RutaProtegida>
            }
          />

          {/* Panel de Configuración: Accesibilidad, Tamaño de fuente y Temas (SEO 2026) */}
          <Route
            path="/configuracion"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Ajustes del Sistema | Accesibilidad y Temas</title>
                  <meta
                    name="description"
                    content="Personalice su experiencia visual, tamaño de fuente y temas dinámicos."
                  />
                </Helmet>
                <ConfiguracionPage />
              </RutaProtegida>
            }
          />

          {/* Panel de superadmin: módulos del sistema */}
          <Route
            path="/admin/modulos"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Módulos del Sistema | Administración</title>
                  <meta
                    name="description"
                    content="Administración de los módulos del sistema (solo superadmin)."
                  />
                </Helmet>
                <AdminModulosPage />
              </RutaProtegida>
            }
          />
          {/* Módulo de personas (coordinador, secretario, servicio, superadmin) */}
          <Route
            path="/personas"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Personas | Gestión Local</title>
                  <meta
                    name="description"
                    content="Gestión de las personas de la congregación."
                  />
                </Helmet>
                <PersonasPage />
              </RutaProtegida>
            }
          />

          <Route
            path="/personas/nueva"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Nueva persona | Gestión Local</title>
                  <meta
                    name="description"
                    content="Alta de una persona de la congregación."
                  />
                </Helmet>
                <NuevaPersonaPage />
              </RutaProtegida>
            }
          />

          <Route
            path="/personas/grupos"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Grupos | Gestión Local</title>
                  <meta
                    name="description"
                    content="Grupos de la congregación: ver, crear, renumerar y cerrar."
                  />
                </Helmet>
                <GruposPage />
              </RutaProtegida>
            }
          />

          <Route
            path="/personas/:id/editar"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Editar persona | Gestión Local</title>
                  <meta
                    name="description"
                    content="Edición de los datos de una persona de la congregación."
                  />
                </Helmet>
                <EditarPersonaPage />
              </RutaProtegida>
            }
          />

          {/* Historial de bloqueos de una persona */}
          <Route
            path="/personas/:id/acceso"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Historial de bloqueos | Gestión Local</title>
                </Helmet>
                <AccessHistoryPage />
              </RutaProtegida>
            }
          />

          {/* Ficha de una persona (coordinador, secretario, servicio, superadmin) */}
          <Route
            path="/personas/:id"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Ficha de persona | Gestión Local</title>
                  <meta
                    name="description"
                    content="Datos e historial de una persona de la congregación."
                  />
                </Helmet>
                <FichaPersonaPage />
              </RutaProtegida>
            }
          />

          {/* Departamentos: encargados y auxiliares (coordinador, secretario, servicio, superadmin) */}
          <Route
            path="/admin/encargados"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Encargados de Departamentos | Administración</title>
                  <meta
                    name="description"
                    content="Asignación de encargados y auxiliares de cada departamento."
                  />
                </Helmet>
                <AdminEncargadosPage />
              </RutaProtegida>
            }
          />

          {/* Panel de superadmin: motivos de asignar y quitar puestos */}
          <Route
            path="/admin/motivos"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Motivos de Puestos | Administración</title>
                  <meta
                    name="description"
                    content="Administración de los motivos para asignar y quitar puestos (solo superadmin)."
                  />
                </Helmet>
                <AdminMotivosPage />
              </RutaProtegida>
            }
          />

          {/* Panel de superadmin: congregaciones */}
          <Route
            path="/admin/congregaciones"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Congregaciones | Administración</title>
                  <meta
                    name="description"
                    content="Administración de las congregaciones del sistema (solo superadmin)."
                  />
                </Helmet>
                <AdminCongregacionesPage />
              </RutaProtegida>
            }
          />

          {/* Panel de superadmin: cargos de la congregación (coordinador, secretario y servicio) */}
          <Route
            path="/admin/cargos"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Cargos de la Congregación | Administración</title>
                  <meta
                    name="description"
                    content="Coordinador, secretario y servicio de cada congregación (solo superadmin)."
                  />
                </Helmet>
                <CargosPage />
              </RutaProtegida>
            }
          />

          {/* Panel de superadmin: motivos de personas y cargos (catálogo único) */}
          <Route
            path="/admin/catalogo-motivos"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Motivos de Personas y Cargos | Administración</title>
                  <meta
                    name="description"
                    content="Catálogo de motivos de alta, baja, cambio de grupo y cargos (solo superadmin)."
                  />
                </Helmet>
                <MotivosCatalogoPage />
              </RutaProtegida>
            }
          />

          {/* Panel de superadmin: pantalla de entrada a la administración del sitio */}
          <Route
            path="/admin/sitio"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Administración del Sitio | Configuración</title>
                  <meta
                    name="description"
                    content="Paneles de administración del sistema (solo superadmin)."
                  />
                </Helmet>
                <SitioAdminPage />
              </RutaProtegida>
            }
          />

          {/* Panel de superadmin: superadministradores (titulares y vigentes) */}
          <Route
            path="/admin/superadmins"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Superadministradores | Administración</title>
                  <meta
                    name="description"
                    content="Personas con acceso total al sitio (solo superadmin)."
                  />
                </Helmet>
                <SuperAdminsPage />
              </RutaProtegida>
            }
          />

          {/* Panel de superadmin: historial de superadministradores (permisos terminados) */}
          <Route
            path="/admin/superadmins/historial"
            element={
              <RutaProtegida>
                <Helmet>
                  <title>Historial de Superadministradores | Administración</title>
                  <meta
                    name="description"
                    content="Permisos de superadministrador que ya terminaron (solo superadmin)."
                  />
                </Helmet>
                <SuperAdminsHistoryPage />
              </RutaProtegida>
            }
          />
        </Routes>
      </main>

      {/* PIE DE PÁGINA: Sincronizado con el estado global y SEO local */}
      <Footer />
    </div>
  );
}

export default App;