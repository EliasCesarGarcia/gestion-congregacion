/**
 * ARCHIVO: SuperAdminPersonData.jsx
 * UBICACIÓN: frontend/src/components/superadmins/SuperAdminPersonData.jsx
 * DESCRIPCIÓN: Datos completos de una persona que es o fue superadmin, en
 * solo lectura. Se muestra dentro del acordeón de SuperAdminCard y pide los
 * datos recién al abrirse: GET /api/admin/superadmins/persona?persona_id=.
 *
 * Tres pestañas del mismo tamaño y en una sola fila, también en el celular,
 * con el mismo estilo que los demás botones (teclado: flechas, Inicio y Fin).
 * El texto de cada pestaña va en UNA SOLA LÍNEA: en el celular se usa un texto
 * corto (Datos, Cong., Altas) y el nombre completo queda para los lectores de
 * pantalla:
 *  1. Datos: personales (foto, ID, usuario...), contacto, situación y registro
 *     (fecha de alta y de baja en bloques fijos, tiempo en alta y notas). En PC
 *     va en dos columnas con las filas alineadas: Datos personales | Contacto
 *     arriba y Situación | Registro abajo, a la misma altura.
 *  2. Congregación: la congregación a la que pertenece (la persona tiene que
 *     existir en una cargada en el sitio). Cada dato va en una fila
 *     "Rótulo: dato" con sangría (FilaSangria): el rótulo en negrita ocupa su
 *     columna y, si el dato se pasa de renglón, las líneas siguientes quedan
 *     alineadas con el dato y no debajo del rótulo. Circuito, región y zona
 *     horaria van juntos en un renglón.
 *  3. Altas y bajas: cada período con sus fechas, tiempo y motivos.
 *
 * Reglas del proyecto: todo el texto a la izquierda (los subtítulos de las
 * secciones van alineados a la izquierda); "Desde" y "Hasta" en bloques separados y siempre en el mismo
 * lugar, con el tiempo total; los rótulos con dos puntos van en negrita
 * (LineaRotulada); textos con t("clave", "Español"); colores jw-*; tamaños en
 * rem; propiedades lógicas; sin opacity-* (se usa jw-texto-suave).
 */

import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { Loader2, Phone } from "lucide-react";
import Aviso from "../ui/Aviso";
import Etiqueta from "../ui/Etiqueta";
import LineaRotulada from "../ui/LineaRotulada";
import TituloSeccion from "../ui/TituloSeccion";
import PersonAvatar from "./PersonAvatar";
import { ROLES } from "../../config/personasConfig";
import { fechaCorta, hoyISO, textoDuracion } from "../../lib/fechas";
import {
  CLASE_BASE,
  COLOR_TINTE,
  ESTADO_ELEGIDO,
  NO_PARTIR,
} from "../../lib/buttonStyles";

const SIN_DATO = "—";

// Una fila "rótulo / valor": en el celular el rótulo va arriba del valor; en
// pantallas anchas, en dos columnas alineadas.
function Fila({ etiqueta, children }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 text-start sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-3">
      <dt className="text-sm text-jw-texto-suave">{etiqueta}</dt>
      <dd className="min-w-0 break-words text-sm font-medium text-jw-text-main">
        {children}
      </dd>
    </div>
  );
}

// Una fila "Rótulo: dato" con sangría: el rótulo (en negrita, con dos puntos)
// ocupa su propia columna también en el celular y, si el dato se pasa de
// renglón, las líneas siguientes quedan alineadas con el dato (no debajo del
// rótulo). Así el rótulo se distingue bien del dato.
function FilaSangria({ etiqueta, children }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-x-3 py-2.5 text-start sm:grid-cols-[8.5rem_1fr]">
      <dt className="text-sm font-semibold text-jw-text-main">{etiqueta}:</dt>
      <dd className="min-w-0 break-words text-sm text-jw-texto-suave">
        {children}
      </dd>
    </div>
  );
}

// Una sección con su subtítulo alineado a la izquierda.
function Seccion({ titulo, children }) {
  return (
    <section className="space-y-1 text-start">
      <TituloSeccion alinear="inicio">{titulo}</TituloSeccion>
      {children}
    </section>
  );
}

// Un mosaico "rótulo arriba, valor abajo" (fechas y tiempo).
function Mosaico({ rotulo, children }) {
  return (
    <div className="min-w-0 rounded-control border border-jw-borde-suave bg-jw-card px-3 py-2">
      <dt className="text-xs text-jw-texto-suave">{rotulo}</dt>
      <dd className="mt-0.5 text-sm font-medium text-jw-text-main">
        {children}
      </dd>
    </div>
  );
}

// Una fecha: siempre de izquierda a derecha. Sin fecha, se avisa.
function Fecha({ valor }) {
  const { t } = useTranslation();
  if (!valor) {
    return (
      <span className="font-normal text-jw-texto-suave">
        {t("per_sin_fecha", "Sin fecha")}
      </span>
    );
  }
  return (
    <span dir="ltr" className="inline-block whitespace-nowrap tabular-nums">
      {fechaCorta(valor)}
    </span>
  );
}

function Duracion({ desde, hasta, hastaHoy }) {
  const { t } = useTranslation();
  const texto = textoDuracion(desde, hastaHoy ? hoyISO() : hasta, t);
  if (!texto) return <span aria-hidden="true">—</span>;
  return (
    <span>
      {texto}
      {hastaHoy && (
        <span className="block text-xs font-normal text-jw-texto-suave">
          {t("per_hasta_hoy", "hasta hoy")}
        </span>
      )}
    </span>
  );
}

// ---------------------------------------------------------------------------

const PESTANAS = ["datos", "congregacion", "estados"];

function SuperAdminPersonData({ personaId }) {
  const { t } = useTranslation();
  const idBase = useId();
  const [pestana, setPestana] = useState("datos");
  // `id` dice a qué persona pertenecen los datos (si no coincide, está cargando).
  const [estado, setEstado] = useState({ id: 0, datos: null, error: "" });
  const cargando = estado.id !== personaId;

  useEffect(() => {
    const control = new AbortController();
    axios
      .get("/api/admin/superadmins/persona", {
        params: { persona_id: personaId },
        signal: control.signal,
      })
      .then(({ data }) => setEstado({ id: personaId, datos: data, error: "" }))
      .catch((err) => {
        if (axios.isCancel(err)) return;
        const detalle =
          typeof err.response?.data === "string" ? err.response.data.trim() : "";
        setEstado({
          id: personaId,
          datos: null,
          error:
            detalle ||
            t("sa_error_datos", "No se pudieron cargar los datos de la persona."),
        });
      });
    return () => control.abort();
  }, [personaId, t]);

  if (cargando) {
    return (
      <div className="flex justify-center border-t border-jw-borde-control py-6" role="status">
        <Loader2 className="h-5 w-5 animate-spin text-jw-accent" />
        <span className="sr-only">{t("per_cargando", "Cargando…")}</span>
      </div>
    );
  }
  if (estado.error) {
    return (
      <div className="border-t border-jw-borde-control p-4">
        <Aviso tono="error">{estado.error}</Aviso>
      </div>
    );
  }

  const { persona: p, congregacion: c, estados } = estado.datos;
  const deBaja = p.estado === "BAJA";
  const rol = ROLES[p.rol_app];
  const nombreCompleto = `${p.apellido} ${p.nombre}`;

  const condicionTexto =
    p.condicion === "A"
      ? t("per_activo", "Activo")
      : p.condicion === "I"
        ? t("per_inactivo", "Inactivo")
        : t("per_sin_condicion_dato", "Sin condición");

  // Teléfono: con código de país ("+54 ...") es un enlace para llamar.
  const telefono = p.contacto || "";
  const hrefTelefono = telefono.startsWith("+")
    ? `tel:+${telefono.replace(/\D/g, "")}`
    : "";
  const lineasDireccion = [
    p.direccion,
    [p.ciudad, p.partido].filter(Boolean).join(", "),
    [p.provincia_estado, p.pais].filter(Boolean).join(", "),
    p.codigo_postal ? `${t("per_cp_corto", "CP")} ${p.codigo_postal}` : "",
  ].filter(Boolean);
  const hayContacto = !!telefono || !!p.email || lineasDireccion.length > 0;

  const ubicacionCong = c
    ? [
        [c.ciudad, c.partido].filter(Boolean).join(", "),
        [c.provincia_estado, c.pais].filter(Boolean).join(", "),
      ].filter(Boolean)
    : [];

  const etiquetas = {
    datos: t("sa_tab_datos", "Datos"),
    congregacion: t("nav_congregation", "Congregación"),
    estados: t("per_h_estado", "Altas y bajas"),
  };
  // Textos cortos para el celular (una sola línea en tres pestañas iguales).
  const etiquetasCortas = {
    datos: t("sa_tab_datos_corto", "Datos"),
    congregacion: t("sa_tab_cong_corto", "Cong."),
    estados: t("sa_tab_estados_corto", "Altas"),
  };

  // Teclado: flechas, Inicio y Fin cambian de pestaña y llevan el foco.
  const alTeclear = (e) => {
    const i = PESTANAS.indexOf(pestana);
    let destino = null;
    if (e.key === "ArrowRight") destino = PESTANAS[(i + 1) % PESTANAS.length];
    if (e.key === "ArrowLeft")
      destino = PESTANAS[(i - 1 + PESTANAS.length) % PESTANAS.length];
    if (e.key === "Home") destino = PESTANAS[0];
    if (e.key === "End") destino = PESTANAS[PESTANAS.length - 1];
    if (destino) {
      e.preventDefault();
      setPestana(destino);
      document.getElementById(`${idBase}-tab-${destino}`)?.focus();
    }
  };

  return (
    <div className="space-y-4 border-t border-jw-borde-control p-4 text-start">
      {/* Pestañas */}
      <div
        role="tablist"
        aria-label={t("sa_tabs_aria", "Secciones de los datos de la persona")}
        className="grid grid-flow-col auto-cols-fr gap-2"
        onKeyDown={alTeclear}
      >
        {PESTANAS.map((clave) => (
          <button
            key={clave}
            id={`${idBase}-tab-${clave}`}
            type="button"
            role="tab"
            aria-selected={pestana === clave}
            aria-controls={`${idBase}-panel-${clave}`}
            tabIndex={pestana === clave ? 0 : -1}
            onClick={() => setPestana(clave)}
            className={`${CLASE_BASE} ${NO_PARTIR} ${COLOR_TINTE} ${ESTADO_ELEGIDO} max-sm:px-1`}
          >
            <span aria-hidden="true" className="sm:hidden">
              {etiquetasCortas[clave]}
            </span>
            <span className="max-sm:sr-only">{etiquetas[clave]}</span>
          </button>
        ))}
      </div>

      {/* 1. Datos */}
      <div
        role="tabpanel"
        id={`${idBase}-panel-datos`}
        aria-labelledby={`${idBase}-tab-datos`}
        hidden={pestana !== "datos"}
      >
        {/* Grilla de dos columnas: Datos personales | Contacto y, debajo,
            Situación | Registro (cada fila arranca a la misma altura). */}
        <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
        <Seccion titulo={t("sa_s_datos", "Datos personales")}>
          <div className="flex items-center gap-4 py-2">
            <PersonAvatar
              key={p.foto_url}
              nombre={nombreCompleto}
              fotoUrl={p.foto_url}
              ancho={200}
              className="h-20 w-20 text-xl"
            />
            <div className="flex flex-wrap gap-1">
              <Etiqueta tono={deBaja ? "aviso" : "ok"}>
                {deBaja ? t("per_baja", "Baja") : t("per_alta", "Alta")}
              </Etiqueta>
              <Etiqueta>{condicionTexto}</Etiqueta>
            </div>
          </div>
          <dl className="divide-y divide-jw-borde-suave">
            <Fila etiqueta={t("per_id", "ID")}>
              <span className="tabular-nums">{p.id}</span>
            </Fila>
            <Fila etiqueta={t("per_f_apellido", "Apellido")}>{p.apellido}</Fila>
            <Fila etiqueta={t("per_f_nombre", "Nombre")}>{p.nombre}</Fila>
            <Fila etiqueta={t("sa_usuario", "Usuario")}>
              {p.usuario || SIN_DATO}
            </Fila>
          </dl>
        </Seccion>
        <Seccion titulo={t("per_contacto", "Contacto")}>
          {hayContacto ? (
            <dl className="divide-y divide-jw-borde-suave">
              {telefono && (
                <Fila etiqueta={t("per_telefono", "Teléfono")}>
                  {hrefTelefono ? (
                    <a
                      href={hrefTelefono}
                      dir="ltr"
                      aria-label={`${t("per_llamar", "Llamar")} ${telefono}`}
                      className="inline-flex items-center gap-1.5 underline decoration-jw-border underline-offset-4 hover:decoration-current"
                    >
                      <Phone size={14} aria-hidden="true" />
                      {telefono}
                    </a>
                  ) : (
                    <span dir="ltr">{telefono}</span>
                  )}
                </Fila>
              )}
              {p.email && (
                <Fila etiqueta={t("per_email", "Email")}>
                  <a
                    href={`mailto:${p.email}`}
                    className="underline decoration-jw-border underline-offset-4 hover:decoration-current"
                  >
                    {p.email}
                  </a>
                </Fila>
              )}
              {lineasDireccion.length > 0 && (
                <Fila etiqueta={t("per_direccion", "Dirección")}>
                  {lineasDireccion.map((linea, i) => (
                    <div key={i}>{linea}</div>
                  ))}
                </Fila>
              )}
            </dl>
          ) : (
            <p className="py-2 text-sm text-jw-texto-suave">
              {t("per_sin_contacto", "Sin datos de contacto.")}
            </p>
          )}
        </Seccion>
        <Seccion titulo={t("per_s_situacion_ficha", "Situación")}>
          <dl className="divide-y divide-jw-borde-suave">
            <Fila etiqueta={t("per_f_sit1", "Situación 1")}>
              {p.situacion_1 || SIN_DATO}
            </Fila>
            <Fila etiqueta={t("per_f_sit2", "Situación 2")}>
              {p.situacion_2 || SIN_DATO}
            </Fila>
            <Fila etiqueta={t("per_f_sit3", "Situación 3")}>
              {p.situacion_3 || SIN_DATO}
            </Fila>
            <Fila etiqueta={t("per_cargo_app", "Cargo en la aplicación")}>
              {rol ? t(rol[0], rol[1]) : p.rol_app || SIN_DATO}
            </Fila>
            <Fila etiqueta={t("per_f_grupo", "Grupo")}>
              {p.grupo != null
                ? `${t("per_grupo", "Grupo")} ${p.grupo}`
                : t("per_sin_grupo", "Sin grupo")}
            </Fila>
          </dl>
        </Seccion>
        <Seccion titulo={t("per_s_registro", "Registro")}>
          <dl className="grid grid-cols-1 gap-2 py-2 sm:grid-cols-3 md:grid-cols-1 xl:grid-cols-3">
            <Mosaico rotulo={t("per_fecha_alta", "Fecha de alta")}>
              <Fecha valor={p.fecha_alta} />
            </Mosaico>
            <Mosaico rotulo={t("per_fecha_baja", "Fecha de baja")}>
              {deBaja ? (
                <Fecha valor={p.fecha_baja} />
              ) : (
                <span aria-hidden="true">—</span>
              )}
            </Mosaico>
            <Mosaico
              rotulo={
                deBaja
                  ? t("per_tiempo_alta", "Tiempo de alta")
                  : t("per_antiguedad", "Antigüedad")
              }
            >
              <Duracion
                desde={p.fecha_alta}
                hasta={p.fecha_baja}
                hastaHoy={!deBaja}
              />
            </Mosaico>
          </dl>
          {p.detalles && (
            <p className="whitespace-pre-line break-words text-sm text-jw-text-main">
              <LineaRotulada rotulo={t("per_detalles", "Detalles")}>
                {p.detalles}
              </LineaRotulada>
            </p>
          )}
        </Seccion>
        </div>
      </div>

      {/* 2. Congregación */}
      <div
        role="tabpanel"
        id={`${idBase}-panel-congregacion`}
        aria-labelledby={`${idBase}-tab-congregacion`}
        hidden={pestana !== "congregacion"}
      >
        <Seccion titulo={t("nav_congregation", "Congregación")}>
          {c ? (
            <div className="text-sm text-jw-text-main">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <p className="min-w-0 break-words text-base font-semibold">
                  {c.nombre}
                  {c.numero_congregacion ? ` · ${c.numero_congregacion}` : ""}
                </p>
                <Etiqueta tono={c.activa ? "ok" : "neutro"}>
                  {c.activa
                    ? t("cong_estado_activa", "Habilitada")
                    : t("cong_estado_deshab", "Deshabilitada")}
                </Etiqueta>
              </div>
              <dl className="divide-y divide-jw-borde-suave border-t border-jw-borde-suave">
                <FilaSangria
                  etiqueta={t("cong_personas_lbl", "Personas en alta")}
                >
                  {c.personas}
                </FilaSangria>
                {(c.direccion || ubicacionCong.length > 0) && (
                  <FilaSangria etiqueta={t("cong_f_direccion", "Dirección")}>
                    {c.direccion && <div>{c.direccion}</div>}
                    {ubicacionCong.map((linea, i) => (
                      <div key={i}>{linea}</div>
                    ))}
                  </FilaSangria>
                )}
                {c.codigo_postal && (
                  <FilaSangria
                    etiqueta={t("cong_f_codigo_postal", "Código postal")}
                  >
                    {c.codigo_postal}
                  </FilaSangria>
                )}
              </dl>
              {(c.circuito || c.region || c.zona_horaria) && (
                <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-jw-borde-suave py-2.5">
                  {c.circuito && (
                    <span>
                      <LineaRotulada rotulo={t("cong_f_circuito", "Circuito")}>
                        {c.circuito}
                      </LineaRotulada>
                    </span>
                  )}
                  {c.region && (
                    <span>
                      <LineaRotulada rotulo={t("cong_f_region", "Región")}>
                        {c.region}
                      </LineaRotulada>
                    </span>
                  )}
                  {c.zona_horaria && (
                    <span>
                      <LineaRotulada rotulo={t("cong_f_zona", "Zona horaria")}>
                        {c.zona_horaria}
                      </LineaRotulada>
                    </span>
                  )}
                </p>
              )}
            </div>
          ) : (
            <Aviso tono="aviso" className="mt-2">
              {t(
                "sa_sin_congregacion",
                "Esta persona no pertenece a ninguna congregación cargada en el sitio.",
              )}
            </Aviso>
          )}
        </Seccion>
      </div>

      {/* 3. Altas y bajas, con motivos */}
      <div
        role="tabpanel"
        id={`${idBase}-panel-estados`}
        aria-labelledby={`${idBase}-tab-estados`}
        hidden={pestana !== "estados"}
      >
        <Seccion titulo={t("per_h_estado", "Altas y bajas")}>
          {estados.length === 0 ? (
            <p className="py-2 text-sm text-jw-texto-suave">
              {t("per_sin_registros", "Sin registros.")}
            </p>
          ) : (
            <ul className="divide-y divide-jw-borde-suave">
              {estados.map((e) => (
                <li key={e.id} className="space-y-2 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-jw-text-main">
                      {t("per_h_periodo_alta", "Período de alta")}
                    </p>
                    {e.vigente ? (
                      <Etiqueta tono="ok">{t("per_vigente", "Vigente")}</Etiqueta>
                    ) : (
                      <Etiqueta>{t("per_finalizado", "Finalizado")}</Etiqueta>
                    )}
                  </div>
                  <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <Mosaico rotulo={t("per_h_alta", "Alta")}>
                      <Fecha valor={e.fecha_alta} />
                    </Mosaico>
                    <Mosaico rotulo={t("per_h_baja", "Baja")}>
                      {e.vigente ? (
                        <span aria-hidden="true">—</span>
                      ) : (
                        <Fecha valor={e.fecha_baja} />
                      )}
                    </Mosaico>
                    <Mosaico rotulo={t("per_h_duracion", "Duración")}>
                      <Duracion
                        desde={e.fecha_alta}
                        hasta={e.fecha_baja}
                        hastaHoy={e.vigente}
                      />
                    </Mosaico>
                  </dl>
                  <div className="space-y-0.5 text-xs text-jw-text-main">
                    <p className="break-words">
                      <LineaRotulada
                        rotulo={t("per_motivo_alta", "Motivo de alta")}
                      >
                        {e.motivo_alta || SIN_DATO}
                      </LineaRotulada>
                    </p>
                    {e.detalles_alta && (
                      <p className="break-words">
                        <LineaRotulada
                          rotulo={t("per_detalles_alta", "Detalles del alta")}
                        >
                          {e.detalles_alta}
                        </LineaRotulada>
                      </p>
                    )}
                    {!e.vigente && (
                      <p className="break-words">
                        <LineaRotulada
                          rotulo={t("per_motivo_baja", "Motivo de baja")}
                        >
                          {e.motivo_baja || SIN_DATO}
                        </LineaRotulada>
                      </p>
                    )}
                    {e.detalles_baja && (
                      <p className="break-words">
                        <LineaRotulada
                          rotulo={t("per_detalles_baja", "Detalles de la baja")}
                        >
                          {e.detalles_baja}
                        </LineaRotulada>
                      </p>
                    )}
                    {e.alta_por && (
                      <p className="break-words">
                        <LineaRotulada
                          rotulo={t("per_alta_por", "Alta por")}
                          dosPuntos={false}
                        >
                          {e.alta_por}
                        </LineaRotulada>
                      </p>
                    )}
                    {e.baja_por && (
                      <p className="break-words">
                        <LineaRotulada
                          rotulo={t("per_baja_por", "Baja por")}
                          dosPuntos={false}
                        >
                          {e.baja_por}
                        </LineaRotulada>
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      </div>
    </div>
  );
}

export default SuperAdminPersonData;