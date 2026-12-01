/**
 * ARCHIVO: ConfiguracionPage.jsx
 * UBICACIÓN: frontend/src/pages/ConfiguracionPage.jsx
 * DESCRIPCIÓN: Panel de ajustes globales del sistema (temas, tamaño de letra
 * e idioma). Todos los cambios se aplican al instante, sin botón "Guardar".
 *
 * PASO 2 del refactor de estilos (cambios respecto a la versión anterior):
 *  - Diseño estándar del proyecto: tarjetas (Tarjeta), títulos (TituloSeccion),
 *    rótulos en negrita (LineaRotulada), botones (Boton), tokens de tema (jw-*),
 *    medidas en rem, propiedades lógicas (start/end) y todo texto con t().
 *  - Temas y idiomas como listas agrupadas (estilo Ajustes de iOS).
 *  - "Automático" usa el ícono SunMoon (sigue la hora del día).
 *  - "Solar" se muestra como "Verano" (solo la etiqueta; el id sigue "solar").
 *  - Se quitó la marca de agua (silueta con tablet) de la tarjeta de temas.
 *  - "Demo Visual en Vivo" pasó a llamarse "Previsualización", con selector de
 *    dispositivo: PC y Laptop (horizontal), Tablet y Celular (vertical).
 *  - Las imágenes de la previsualización salen del registro de temas
 *    (themeConfig.js), ya no hay un mapa repetido acá.
 *
 * PASO 3: la lista de temas, sus colores y sus imágenes salen del registro
 * único (config/themeConfig.js). Para agregar un tema solo se toca ese
 * archivo (y, si el ícono es nuevo, el mapa ICONOS de acá abajo).
 * El botón "Volver" queda siempre alineado al inicio (izquierda en español).
 *
 * T2: en la Previsualización, el botón "Ver imagen" abre una ventana con la
 * foto de fondo del tema sola y completa (components/configuracion/
 * VisorImagen.jsx), con selector Mañana / Tarde / Noche y flechas para pasar de
 * un dispositivo al siguiente. Si el tema no tiene foto, el botón queda
 * desactivado y lo explica.
 * T1: el buscador de idiomas usa el campo claro con tinte del tema.
 */

import { useContext, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Baseline,
  Check,
  ChevronLeft,
  ChevronRight,
  Flower2,
  Laptop,
  Leaf,
  Maximize2,
  Monitor,
  Moon,
  Search,
  Smartphone,
  Sun,
  SunMoon,
  Tablet,
  Terminal,
  Waves,
} from "lucide-react";

import { AppContext } from "../context/AppContext";
import { HORARIOS, TEMAS, imagenesDe, paletaDe } from "../config/themeConfig";
import VisorImagen from "../components/configuracion/VisorImagen";
import Boton from "../components/ui/Boton";
import LineaRotulada from "../components/ui/LineaRotulada";
import Tarjeta from "../components/ui/Tarjeta";
import TituloSeccion from "../components/ui/TituloSeccion";

// Íconos de los temas: el registro (themeConfig.js) guarda solo el nombre.
const ICONOS = {
  SunMoon,
  Waves,
  Leaf,
  Moon,
  Sun,
  Terminal,
  Flower2,
};

// Idiomas de la lista. `name` es el nombre en el propio idioma (no se traduce)
// y `key` es la clave con la traducción de ese nombre al idioma actual.
const supportedLanguages = [
  { code: "es", name: "Español", key: "lang_es" },
  { code: "en", name: "English", key: "lang_en" },
  { code: "de", name: "Deutsch", key: "lang_de" },
  { code: "fr", name: "Français", key: "lang_fr" },
  { code: "pt", name: "Português", key: "lang_pt" },
  { code: "it", name: "Italiano", key: "lang_it" },
  { code: "nl", name: "Nederlands", key: "lang_nl" },
  { code: "ru", name: "Русский", key: "lang_ru" },
  { code: "el", name: "Ελληνικά", key: "lang_el" },
  { code: "ja", name: "日本語", key: "lang_ja" },
  { code: "zh-CN", name: "简体中文", key: "lang_zh_cn" },
  { code: "ko", name: "한국어", key: "lang_ko" },
  { code: "id", name: "Bahasa Indonesia", key: "lang_id" },
  { code: "vi", name: "Tiếng Việt", key: "lang_vi" },
  { code: "sw", name: "Kiswahili", key: "lang_sw" },
  { code: "af", name: "Afrikaans", key: "lang_af" },
  { code: "sq", name: "Shqip", key: "lang_sq" },
  { code: "am", name: "አማርኛ", key: "lang_am" },
  { code: "ar", name: "العربية", key: "lang_ar" },
  { code: "he", name: "עברית", key: "lang_he" },
  { code: "ca", name: "Català", key: "lang_ca" },
  { code: "zh-TW", name: "繁體中文", key: "lang_zh_tw" },
  { code: "hr", name: "Hrvatski", key: "lang_hr" },
  { code: "cs", name: "Čeština", key: "lang_cs" },
  { code: "da", name: "Dansk", key: "lang_da" },
  { code: "ee", name: "Eʋegbe", key: "lang_ee" },
  { code: "fi", name: "Suomi", key: "lang_fi" },
  { code: "ht", name: "Kreyòl ayisyen", key: "lang_ht" },
  { code: "haw", name: "ʻŌlelo Hawaiʻi", key: "lang_haw" },
  { code: "hi", name: "हिन्दी", key: "lang_hi" },
  { code: "hu", name: "Magyar", key: "lang_hu" },
  { code: "ilo", name: "Ilokano", key: "lang_ilo" },
  { code: "jam", name: "Patois", key: "lang_jam" },
  { code: "lr", name: "Liberian English", key: "lang_lr" },
  { code: "mg", name: "Malagasy", key: "lang_mg" },
  { code: "ml", name: "മലയാളം", key: "lang_ml" },
  { code: "no", name: "Norsk", key: "lang_no" },
  { code: "pap", name: "Papiamentu", key: "lang_pap" },
  { code: "pcm", name: "Naijá", key: "lang_pcm" },
  { code: "pl", name: "Polski", key: "lang_pl" },
  { code: "ro", name: "Română", key: "lang_ro" },
  { code: "nso", name: "Sepedi", key: "lang_nso" },
  { code: "st", name: "Sesotho", key: "lang_st" },
  { code: "sk", name: "Slovenčina", key: "lang_sk" },
  { code: "sl", name: "Slovenščina", key: "lang_sl" },
  { code: "sv", name: "Svenska", key: "lang_sv" },
  { code: "tl", name: "Tagalog", key: "lang_tl" },
  { code: "ta", name: "தமிழ்", key: "lang_ta" },
  { code: "th", name: "ไทย", key: "lang_th" },
  { code: "tr", name: "Türkçe", key: "lang_tr" },
  { code: "tw", name: "Twi", key: "lang_tw" },
  { code: "uk", name: "Українська", key: "lang_uk" },
  { code: "xh", name: "isiXhosa", key: "lang_xh" },
  { code: "zu", name: "isiZulu", key: "lang_zu" },
  { code: "gn", name: "Avañe'ẽ", key: "lang_gn" },
  { code: "qu", name: "Runasimi", key: "lang_qu" },
];

const FONT_SIZES = ["small", "normal", "large", "extra"];

// Tamaño de la "A" de cada posición del slider (clases completas, en rem).
const FONT_OPTIONS = [
  { id: "small", claseIcono: "size-4", strokeWidth: 2 },
  { id: "normal", claseIcono: "size-5", strokeWidth: 2 },
  { id: "large", claseIcono: "size-6", strokeWidth: 2.5 },
  { id: "extra", claseIcono: "size-7", strokeWidth: 2.5 },
];

// Dispositivos de la previsualización. `formato` elige la imagen:
//   "pc"    = horizontal (PC y laptop)
//   "movil" = vertical (tablet y celular)
// Las medidas están en rem para que crezcan con el tamaño de letra y
// respetan la proporción de cada pantalla (16:9, 16:10, 3:4 y 9:19,5).
const DISPOSITIVOS = [
  { id: "pc", icono: Monitor, formato: "pc", ancho: "14rem", alto: "7.875rem" },
  {
    id: "laptop",
    icono: Laptop,
    formato: "pc",
    ancho: "13rem",
    alto: "8.125rem",
  },
  {
    id: "tablet",
    icono: Tablet,
    formato: "movil",
    ancho: "9.375rem",
    alto: "12.5rem",
  },
  {
    id: "celular",
    icono: Smartphone,
    formato: "movil",
    ancho: "6.25rem",
    alto: "13.5rem",
  },
];

// Al entrar, la previsualización muestra el dispositivo que se está usando.
const detectarDispositivo = () => {
  const ancho = window.innerWidth;
  if (ancho < 640) return "celular";
  if (ancho < 1024) return "tablet";
  return "pc";
};

// Estilo común de las filas de las listas (temas e idiomas).
const CLASE_FILA =
  "flex w-full min-h-11 items-center gap-3 px-3 py-2 text-start transition-colors hover:bg-jw-fondo-hover";

// Estilo común de los botones redondos de la previsualización.
const CLASE_BOTON_REDONDO =
  "absolute top-1/2 z-40 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-jw-borde-suave bg-jw-card text-jw-text-main shadow-flotante transition active:scale-95 hover:bg-jw-fondo-hover";

function ConfiguracionPage() {
  const { userTheme, setUserTheme, fontSize, setFontSize } =
    useContext(AppContext);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  // Idiomas de derecha a izquierda (árabe, hebreo): se invierte el carrusel.
  const isRtl = i18n.dir
    ? i18n.dir() === "rtl"
    : ["ar", "he"].includes(i18n.language);

  const [searchTerm, setSearchTerm] = useState("");
  const [previewIndex, setPreviewIndex] = useState(0);
  const [dispositivoId, setDispositivoId] = useState(detectarDispositivo);
  const [visorAbierto, setVisorAbierto] = useState(false);

  const labels = [
    t("time_morning", "Mañana"),
    t("time_afternoon", "Tarde"),
    t("time_night", "Noche"),
  ];

  // Lista de temas armada desde el registro (themeConfig.js)
  const themes = TEMAS.map((tema) => ({
    id: tema.id,
    name: t(tema.nombre.clave, tema.nombre.defecto),
    desc: tema.descripcion
      ? t(tema.descripcion.clave, tema.descripcion.defecto)
      : null,
    icon: ICONOS[tema.icono] ?? Sun,
  }));

  const nombresDispositivo = {
    pc: t("device_pc", "PC"),
    laptop: t("device_laptop", "Laptop"),
    tablet: t("device_tablet", "Tablet"),
    celular: t("device_mobile", "Celular"),
  };

  const nombresTamano = {
    small: t("fontSize_small", "Pequeño"),
    normal: t("fontSize_normal", "Normal"),
    large: t("fontSize_large", "Grande"),
    extra: t("fontSize_extra", "Extra grande"),
  };

  // Filtro de idiomas: busca en el nombre propio ("Deutsch") y en el nombre
  // traducido al idioma actual ("Alemán").
  const filteredLanguages = useMemo(() => {
    if (!searchTerm) return supportedLanguages;
    const buscado = searchTerm.toLowerCase();
    return supportedLanguages.filter(
      (lang) =>
        lang.name.toLowerCase().includes(buscado) ||
        t(lang.key).toLowerCase().includes(buscado),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, i18n.language]);

  const dispositivo =
    DISPOSITIVOS.find((d) => d.id === dispositivoId) ?? DISPOSITIVOS[0];

  // ¿El tema activo tiene foto de fondo? (Automático, Verano, Retro y
  // Primavera no la tienen.)
  const tieneFoto = !!imagenesDe(userTheme, HORARIOS[previewIndex]);

  const nextPreview = () => setPreviewIndex((prev) => (prev + 1) % 3);
  const prevPreview = () => setPreviewIndex((prev) => (prev - 1 + 3) % 3);

  const sliderValue = FONT_SIZES.indexOf(fontSize);
  const handleSliderChange = (e) =>
    setFontSize(FONT_SIZES[parseInt(e.target.value, 10)]);

  return (
    <div
      className="relative min-h-screen overflow-hidden bg-transparent pb-10 font-sans"
      dir={isRtl ? "rtl" : "ltr"}
    >
      {/* Resplandor decorativo con el color de acento del tema */}
      <div
        className="pointer-events-none absolute start-0 top-0 h-96 w-full opacity-10"
        style={{
          background:
            "radial-gradient(circle at top, var(--color-jw-accent) 0%, transparent 70%)",
        }}
        aria-hidden="true"
      />

      <h1 className="sr-only">{t("nav_config", "Configuración")}</h1>

      {/* ENCABEZADO */}
      <div className="relative z-10 mx-auto max-w-6xl px-4 pt-6 text-start">
        <Boton
          variante="suave"
          className="bg-jw-card shadow-tarjeta"
          onClick={() => navigate(-1)}
        >
          <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
          {t("config_back", "Volver")}
        </Boton>
      </div>

      {/* CONTENEDOR MAESTRO: dos columnas en pantallas grandes */}
      <main className="relative z-10 mx-auto mt-2 grid max-w-6xl grid-cols-1 items-stretch gap-5 p-4 lg:grid-cols-2">
        {/* ===================================================== */}
        {/* 1. TEMAS VISUALES (lista agrupada)                      */}
        {/* ===================================================== */}
        <Tarjeta className="shadow-tarjeta">
          <TituloSeccion>{t("themes_title", "Temas Visuales")}</TituloSeccion>
          <p className="mt-2 text-center text-xs text-jw-texto-tenue">
            {t("themes_subtitle", "Personaliza tu entorno")}
          </p>

          <div
            role="radiogroup"
            aria-label={t("themes_title", "Temas Visuales")}
            className="mt-4 divide-y divide-jw-borde-suave overflow-hidden rounded-control border border-jw-borde-suave"
          >
            {themes.map((tema) => {
              const Icono = tema.icon;
              const activo = userTheme === tema.id;
              return (
                <button
                  key={tema.id}
                  type="button"
                  role="radio"
                  aria-checked={activo}
                  onClick={() => setUserTheme(tema.id)}
                  className={`${CLASE_FILA} ${activo ? "bg-jw-fondo-campo" : ""}`}
                >
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                      activo
                        ? "bg-jw-accent text-jw-sobre-accent"
                        : "bg-jw-fondo-campo text-jw-text-main"
                    }`}
                  >
                    <Icono className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-sm text-jw-text-main ${activo ? "font-semibold" : "font-medium"}`}
                    >
                      {tema.name}
                    </span>
                    {tema.desc && (
                      <span className="block text-xs text-jw-texto-tenue">
                        {tema.desc}
                      </span>
                    )}
                  </span>
                  {activo && (
                    <Check
                      className="size-5 shrink-0 text-jw-text-main"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </Tarjeta>

        {/* ===================================================== */}
        {/* 2. PREVISUALIZACIÓN (selector de dispositivo + 3D)      */}
        {/* ===================================================== */}
        <Tarjeta className="flex flex-col overflow-hidden shadow-tarjeta">
          <TituloSeccion>
            {t("demo_visual_title", "Previsualización")}
          </TituloSeccion>

          {/* Selector de dispositivo: PC y Laptop (horizontal), Tablet y Celular (vertical) */}
          <div
            role="radiogroup"
            aria-label={t(
              "preview_device_label",
              "Dispositivo de la previsualización",
            )}
            className="mt-4 grid grid-cols-4 gap-1 rounded-control bg-jw-fondo-campo p-1"
          >
            {DISPOSITIVOS.map((d) => {
              const Icono = d.icono;
              const activo = dispositivo.id === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  role="radio"
                  aria-checked={activo}
                  onClick={() => setDispositivoId(d.id)}
                  className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-xs transition ${
                    activo
                      ? "bg-jw-card font-semibold text-jw-text-main shadow-tarjeta"
                      : "font-medium text-jw-texto-suave hover:text-jw-text-main"
                  }`}
                >
                  <Icono className="size-4" aria-hidden="true" />
                  <span className="max-w-full truncate">
                    {nombresDispositivo[d.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Carrusel 3D de los tres horarios. Las medidas van en rem para
              escalar con el tamaño de letra. */}
          <div
            className="relative mt-4 flex h-[16rem] w-full items-center justify-center"
            style={{ perspective: "1000px" }}
          >
            {HORARIOS.map((time, idx) => {
              let offset = idx - previewIndex;
              if (offset === 2) offset = -1;
              if (offset === -2) offset = 1;

              const isActive = offset === 0;

              // En idiomas RTL se invierte el desplazamiento y el giro
              const translateX = isRtl ? offset * -55 : offset * 55;
              const translateZ = isActive ? 0 : -6; // rem
              const rotateY = isRtl ? offset * 15 : offset * -15;
              const scale = isActive ? 1 : 0.85;

              const colors = paletaDe(userTheme, time);
              const bgImage =
                imagenesDe(userTheme, time)?.[dispositivo.formato] ?? null;

              return (
                <div
                  key={time}
                  className="absolute overflow-hidden rounded-2xl border border-jw-borde-suave shadow-hoja transition-all duration-700 ease-apple"
                  style={{
                    width: dispositivo.ancho,
                    height: dispositivo.alto,
                    transform: `translateX(${translateX}%) translateZ(${translateZ}rem) rotateY(${rotateY}deg) scale(${scale})`,
                    opacity: isActive ? 1 : 0.3,
                    zIndex: isActive ? 30 : 10,
                    backgroundColor: colors.body,
                    backgroundImage: bgImage ? `url(${bgImage})` : "none",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }}
                >
                  {/* Maqueta de pantalla con los colores del tema y horario */}
                  <div className="relative flex h-full w-full flex-col">
                    <div
                      className="flex h-5 items-center justify-between px-2"
                      style={{ backgroundColor: colors.navy }}
                    >
                      <div
                        className="size-2 rounded-full"
                        style={{
                          backgroundColor: colors.text_light,
                          opacity: 0.5,
                        }}
                      />
                      <div
                        className="h-1.5 w-8 rounded"
                        style={{
                          backgroundColor: colors.text_light,
                          opacity: 0.5,
                        }}
                      />
                      <div
                        className="size-3 rounded-full"
                        style={{ backgroundColor: colors.accent }}
                      />
                    </div>

                    <div className="flex flex-1 flex-col gap-2 p-2.5">
                      <div
                        className="h-2 w-2/3 rounded"
                        style={{ backgroundColor: colors.navy, opacity: 0.3 }}
                      />
                      <div
                        className="flex h-10 w-full items-center rounded px-2"
                        style={{ backgroundColor: colors.card }}
                      >
                        <div
                          className="me-1.5 size-5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: colors.accent,
                            opacity: 0.8,
                          }}
                        />
                        <div
                          className="h-1.5 w-3/4 rounded"
                          style={{
                            backgroundColor: colors.text_main,
                            opacity: 0.2,
                          }}
                        />
                      </div>
                    </div>

                    {/* Etiqueta del horario. Va sobre una foto cualquiera:
                        por eso lleva fondo oscuro y texto claro fijos. */}
                    {isActive && (
                      <div className="absolute inset-x-0 bottom-2 flex justify-center">
                        <span className="rounded-full bg-black/60 px-2 py-0.5 text-[0.625rem] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                          {labels[idx]}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              aria-label={t("preview_prev", "Horario anterior")}
              onClick={prevPreview}
              className={`${CLASE_BOTON_REDONDO} start-0`}
            >
              <ChevronLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t("preview_next", "Horario siguiente")}
              onClick={nextPreview}
              className={`${CLASE_BOTON_REDONDO} end-0`}
            >
              <ChevronRight
                className="size-5 rtl:rotate-180"
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Ver la foto de fondo sola y completa (ventana aparte) */}
          <div className="mt-3 flex flex-col items-start gap-1.5">
            <Boton
              variante="suave"
              icono={Maximize2}
              disabled={!tieneFoto}
              onClick={() => setVisorAbierto(true)}
            >
              {t("preview_ver_imagen", "Ver imagen")}
            </Boton>
            {!tieneFoto && (
              <p className="text-xs text-jw-texto-suave">
                {t("preview_sin_imagen", "Este tema no tiene foto de fondo.")}
              </p>
            )}
          </div>

          {visorAbierto && (
            <VisorImagen
              temaId={userTheme}
              nombreTema={themes.find((x) => x.id === userTheme)?.name ?? ""}
              dispositivos={DISPOSITIVOS}
              nombresDispositivo={nombresDispositivo}
              nombresHorario={labels}
              dispositivoInicial={dispositivo.id}
              horarioInicial={previewIndex}
              onCerrar={() => setVisorAbierto(false)}
            />
          )}
        </Tarjeta>

        {/* ===================================================== */}
        {/* 3. TAMAÑO DE TEXTO                                      */}
        {/* ===================================================== */}
        <Tarjeta className="shadow-tarjeta">
          <TituloSeccion>{t("fontSize_title", "Tamaño de Texto")}</TituloSeccion>
          <p className="mt-2 text-center text-xs text-jw-texto-tenue">
            {t("fontSize_subtitle", "Ajuste horizontal dinámico")}
          </p>

          <p className="mt-4 text-sm text-jw-text-main">
            <LineaRotulada rotulo={t("fontSize_actual", "Tamaño actual")}>
              {nombresTamano[fontSize]}
            </LineaRotulada>
          </p>

          {/* Slider: línea, marcas con la "A" y el control real (invisible)
              encima. Los 12 px de margen son la mitad del pulgar (24 px). */}
          <div className="relative mt-4 w-full pb-10 pt-2">
            <div className="relative flex h-6 w-full items-center">
              <div className="pointer-events-none absolute inset-x-[12px] h-1 rounded-full bg-jw-border" />

              <div className="pointer-events-none absolute inset-x-[12px] h-full">
                {FONT_OPTIONS.map((option, index) => {
                  const percent = (index / 3) * 100;
                  const activo = fontSize === option.id;
                  return (
                    <div
                      key={option.id}
                      className="absolute flex h-full -translate-x-1/2 flex-col items-center justify-center rtl:translate-x-1/2"
                      style={{ insetInlineStart: `${percent}%` }}
                    >
                      <div
                        className={`size-3 rounded-full border-2 transition-all duration-300 ${
                          activo
                            ? "scale-150 border-jw-accent bg-jw-accent shadow-[0_0_15px_var(--color-jw-accent)]"
                            : "border-jw-border bg-jw-body"
                        }`}
                      />
                      <div
                        className={`absolute top-8 transition-all duration-300 ${
                          activo
                            ? "scale-110 text-jw-text-main"
                            : "text-jw-texto-tenue"
                        }`}
                      >
                        <Baseline
                          className={option.claseIcono}
                          strokeWidth={option.strokeWidth}
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <input
                type="range"
                min="0"
                max="3"
                step="1"
                value={sliderValue}
                onChange={handleSliderChange}
                className="custom-slider absolute inset-0 z-10 m-0 h-full w-full"
                aria-label={t("fontSize_aria", "Ajustar tamaño de texto")}
                aria-valuetext={nombresTamano[fontSize]}
              />
            </div>
          </div>
        </Tarjeta>

        {/* ===================================================== */}
        {/* 4. DEMO DE LECTURA                                      */}
        {/* ===================================================== */}
        <Tarjeta className="flex flex-col shadow-tarjeta">
          <TituloSeccion>
            {t("demo_reading_title", "Demo de Lectura")}
          </TituloSeccion>

          <div className="mt-4 flex flex-1 flex-col justify-center gap-3 rounded-control border border-jw-borde-suave bg-jw-fondo-campo p-4">
            <h3 className="text-lg font-bold leading-tight text-jw-text-main">
              {t("demo_reading_header", "Título de Ejemplo")}
            </h3>
            <p className="text-base leading-relaxed text-jw-texto-suave">
              {t(
                "demo_reading_p",
                "El texto de la plataforma se ajustará dinámicamente. Esto mejora la legibilidad para todos los usuarios.",
              )}
            </p>
            <Boton className="self-start">
              {t("demo_reading_button", "Botón de Acción")}
            </Boton>
          </div>
        </Tarjeta>

        {/* ===================================================== */}
        {/* 5. IDIOMA (lista agrupada con buscador)                 */}
        {/* ===================================================== */}
        <Tarjeta className="shadow-tarjeta">
          <TituloSeccion>{t("lang_title", "Idioma")}</TituloSeccion>
          <p className="mt-2 text-center text-xs text-jw-texto-tenue">
            {t("lang_subtitle", "Selecciona tu preferencia")}
          </p>

          <div className="relative mt-4">
            <Search
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-jw-campo-placeholder"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t("lang_search", "Buscar idioma...")}
              aria-label={t("lang_search", "Buscar idioma...")}
              className="w-full rounded-control border border-jw-borde-control bg-jw-campo-fondo py-2 pe-4 ps-10 text-start text-sm text-jw-campo-texto shadow-campo outline-none transition-colors [color-scheme:light] placeholder:text-jw-campo-placeholder hover:border-jw-foco/70 focus:border-jw-foco focus:ring-2 focus:ring-jw-foco/50"
            />
          </div>

          <div className="custom-scrollbar mt-3 max-h-[18rem] divide-y divide-jw-borde-suave overflow-y-auto rounded-control border border-jw-borde-suave">
            {filteredLanguages.length === 0 && (
              <p className="px-3 py-4 text-sm text-jw-texto-tenue">
                {t("lang_no_results", "No se encontraron idiomas")}
              </p>
            )}
            {filteredLanguages.map((lang) => {
              const activo = i18n.language.startsWith(lang.code);
              return (
                <button
                  key={lang.code}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => {
                    i18n.changeLanguage(lang.code);
                    setSearchTerm("");
                  }}
                  className={`${CLASE_FILA} ${activo ? "bg-jw-fondo-campo" : ""}`}
                >
                  <span className="min-w-0 flex-1">
                    <span
                      lang={lang.code}
                      className={`block text-sm text-jw-text-main ${activo ? "font-semibold" : "font-medium"}`}
                    >
                      {lang.name}
                    </span>
                    <span className="block text-xs text-jw-texto-tenue">
                      {t(lang.key)}
                    </span>
                  </span>
                  {activo && (
                    <Check
                      className="size-5 shrink-0 text-jw-text-main"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </Tarjeta>
      </main>
    </div>
  );
}

export default ConfiguracionPage;
