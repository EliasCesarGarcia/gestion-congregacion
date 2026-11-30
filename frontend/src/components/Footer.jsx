/**
 * ARCHIVO: Footer.jsx
 * UBICACIÓN: frontend/src/components/Footer.jsx
 * DESCRIPCIÓN: Pie de página institucional optimizado para estabilidad visual.
 * Se eliminaron los contenedores de ancho máximo relativo para evitar
 * desplazamientos al cambiar el tamaño de fuente (SEO 2026).
 * Incluye marcado semántico Schema.org para mejorar el posicionamiento local.
 *
 * PASO 4 (contraste): sin grises ni blancos fijos. Todos los textos y las
 * líneas separadoras usan text-jw-text-light, que AppContext corrige si el
 * color del tema no se lee sobre el color del encabezado.
 *
 * P1 (legibilidad): el fondo ahora es SÓLIDO (antes era translúcido al 65 %,
 * y la foto del tema se mezclaba con el texto). Los textos pasan de
 * font-light a font-normal y se quitó la opacidad de los textos chicos
 * (la opacidad los debilitaba justo donde menos se pueden permitir). Solo los
 * íconos decorativos conservan algo de transparencia.
 *
 * P5 (propiedades lógicas): sin text-left / text-right. Todo el texto va
 * alineado al inicio (text-start), también en idiomas de derecha a izquierda;
 * el bloque de ayuda y legales se acomoda al final de la fila con ms-auto.
 */

// --- IMPORTACIONES DE LIBRERÍAS Y COMPONENTES ---
import React, { useContext } from "react";
import { AppContext } from "../context/AppContext";
import { MapPin, Globe, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

function Footer() {
  // --- 1. CONFIGURACIÓN Y ESTADOS DEL CONTEXTO ---
  const { t, i18n } = useTranslation();

  // Solo se lee 'user', que es lo único que usa el Footer
  const { user } = useContext(AppContext);

  // Detección de dirección (LTR / RTL): solo para el atributo dir del <footer>
  const isRtl = i18n.dir
    ? i18n.dir() === "rtl"
    : ["ar", "he"].includes(i18n.language);

  // El footer solo es visible si hay un usuario autenticado
  if (!user) return null;

  /**
   * Mapea la región de la base de datos a una clave de traducción
   * @param {string} regionName Nombre de la región en la base de datos
   * @returns {string} Clave de traducción
   */
  const getRegionKey = (regionName) => {
    const map = {
      Asia: "region_asia",
      África: "region_africa",
      Europa: "region_europa",
      "América del Norte": "region_north_america",
      "América Central": "region_central_america",
      "América del Sur": "region_south_america",
      Oceanía: "region_oceania",
    };
    return map[regionName] || "nav_undefined";
  };

  return (
    /**
     * --- CONTENEDOR PRINCIPAL DEL PIE DE PÁGINA ---
     * bg-jw-navy: fondo SÓLIDO del color del encabezado del tema y horario.
     * border-t: línea superior decorativa institucional.
     * px-2 sm:px-6: alineación horizontal idéntica a la del Navbar.
     */
    <footer
      dir={isRtl ? "rtl" : "ltr"}
      className="bg-jw-navy w-full border-t border-jw-blue/30 text-jw-text-light py-3 px-2 sm:px-6 mt-auto overflow-hidden transition-colors duration-1000 relative text-start"
    >
      {/* Capa de imagen estática para el Footer */}
      <div className="theme-bg-footer"></div>

      {/*
          --- ESTRUCTURA DE MICRODATOS (SEO 2026) ---
          itemScope/itemType: indica a los motores de búsqueda que este bloque
          contiene información estructurada sobre una Organización.
      */}
      <div
        className="w-full flex flex-col sm:flex-row flex-wrap justify-start items-start gap-4 sm:gap-6 min-w-0 relative z-10"
        itemScope
        itemType="https://schema.org/Organization"
      >
        {/* --- SECCIÓN IZQUIERDA: IDENTIDAD Y LOCALIZACIÓN --- */}
        <div className="flex flex-col items-start text-start min-w-0 max-w-full md:flex-1">
          <h3 className="text-sm font-semibold tracking-tight truncate w-full mb-1 flex items-center gap-1.5">
            <span itemProp="name">
              {t("nav_congregation", "Congregación")} {user.congregacion_nombre}
            </span>
            {/* <bdi> garantiza que los paréntesis se vean bien en hebreo/árabe */}
            <span className="text-xs font-normal shrink-0">
              <bdi>({user.numero_congregacion})</bdi>
            </span>

            {/* Separador vertical + circuito (solo si la congregación lo tiene cargado) */}
            {user.circuito && String(user.circuito).trim() !== "" && (
              <>
                <span
                  aria-hidden="true"
                  className="h-3.5 w-px bg-jw-text-light/40 mx-1.5 shrink-0"
                />
                <span className="text-xs font-normal shrink-0">
                  {t("nav_circuit", "Circuito")} <bdi>{user.circuito}</bdi>
                </span>
              </>
            )}
          </h3>

          <div className="space-y-2 w-full">
            {/* DIRECCIÓN POSTAL SEMÁNTICA (Schema.org) */}
            <address
              className="flex items-center gap-2 text-xs font-normal not-italic w-full min-w-0 text-start"
              itemProp="address"
              itemScope
              itemType="https://schema.org/PostalAddress"
            >
              <MapPin
                className="w-3.5 h-3.5 opacity-70 shrink-0"
                aria-hidden="true"
              />
              <p className="flex flex-wrap items-baseline min-w-0 flex-1 justify-start text-start">
                {/* Calle: texto + coma (condicional) */}
                {user.direccion && (
                  <span
                    itemProp="streetAddress"
                    className="truncate flex-shrink-0"
                  >
                    {user.direccion}
                    {user.ciudad || user.partido || user.provincia || user.pais
                      ? ",\u00A0"
                      : ""}{" "}
                  </span>
                )}
                {/* Ciudad: texto + coma (condicional) */}
                {user.ciudad && (
                  <span
                    itemProp="addressLocality"
                    className="truncate flex-shrink-0"
                  >
                    {user.ciudad}
                    {user.partido || user.provincia || user.pais
                      ? ",\u00A0"
                      : ""}{" "}
                  </span>
                )}
                {/* Partido: texto + coma (condicional) */}
                {user.partido && (
                  <span className="truncate flex-shrink-0">
                    {user.partido}
                    {user.provincia || user.pais ? ",\u00A0" : ""}{" "}
                  </span>
                )}
                {/* Provincia: texto + coma (condicional) */}{" "}
                {user.provincia && (
                  <span
                    itemProp="addressRegion"
                    className="truncate flex-shrink-0"
                  >
                    {user.provincia}
                    {user.pais ? ",\u00A0" : ""}{" "}
                  </span>
                )}
                {/* País */}
                {user.pais && (
                  <span
                    itemProp="addressCountry"
                    className="truncate flex-shrink-0"
                  >
                    {user.pais}
                  </span>
                )}
                {/* Separador + código postal (solo si la congregación lo tiene cargado) */}
                {user.codigo_postal &&
                  String(user.codigo_postal).trim() !== "" && (
                    <>
                      <span
                        aria-hidden="true"
                        className="h-3 w-px bg-jw-text-light/40 mx-2 self-center shrink-0"
                      />
                      <span className="shrink-0">
                        {t("nav_postal_code", "CP")}{" "}
                        <bdi itemProp="postalCode">{user.codigo_postal}</bdi>
                      </span>
                    </>
                  )}
              </p>
            </address>

            {/* REGIÓN GEOGRÁFICA INTERNA */}
            <div className="flex items-center gap-2 text-xs text-jw-text-light font-normal w-full min-w-0 text-start">
              <Globe
                className="w-3.5 h-3.5 opacity-70 shrink-0"
                aria-hidden="true"
              />
              <p className="truncate flex-1 uppercase tracking-widest text-[0.7rem] font-medium text-start">
                {t("nav_region", "Región")}{" "}
                {user.region
                  ? t(getRegionKey(user.region), user.region)
                  : t("nav_undefined", "No asignada")}
              </p>
            </div>
          </div>
        </div>

        {/* --- SECCIÓN DERECHA: ENLACES DE SOPORTE Y LEGAL --- */}
        {/* Texto siempre al inicio; el bloque se acomoda al final de la fila (sm:ms-auto) */}
        <div className="flex flex-col items-start text-start gap-2 max-w-full shrink-0 pt-3 sm:pt-0 border-t border-jw-text-light/20 sm:border-none w-full sm:w-auto sm:ms-auto">
          {/* Enlace al Centro de Ayuda */}
          <Link
            to="/contacto"
            className="text-xs font-medium underline-offset-4 hover:underline flex items-center gap-1.5"
          >
            <ShieldCheck
              className="w-3.5 h-3.5 text-jw-text-light"
              aria-hidden="true"
            />
            {t("nav_help_contact", "Centro de Ayuda y Contacto")}
          </Link>

          {/* Copyright y atribución institucional */}
          <p className="text-[0.7rem] tracking-[0.15em] uppercase font-normal">
            © 2026 {t("footer_title", "GESTIÓN LOCAL TEOCRÁTICA")} •{" "}
            <span itemProp="areaServed">
              {t("footer_use", "Uso Institucional")}
            </span>
          </p>

          {/* Versión */}
          <p className="text-[0.7rem] text-jw-text-light tracking-[0.15em] uppercase font-normal">
            S.G. v2.6 •{" "}
            <span itemProp="areaServed">
              {t("footer_terms", "Condiciones de Uso")}
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
