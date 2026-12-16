/**
 * ARCHIVO: FichaPersonaPage.jsx
 * UBICACIÓN: frontend/src/pages/FichaPersonaPage.jsx
 * DESCRIPCIÓN: Ficha de una persona con sus historiales. Ruta: /personas/:id.
 * La ven coordinador, secretario, servicio (de su congregación) y superadmin.
 *
 * Jerarquía de la pantalla (de lo más importante a lo menos):
 *  1. Identidad: foto, apellido y nombre, ID, alta/baja y condición.
 *  2. Contacto: teléfono, email y dirección (solo lo que tiene).
 *  3. Situación, por orden: situación 1, situación 2 y situación 3; después
 *     el cargo en la aplicación, el grupo y la condición.
 *  4. Registro: fechas de alta y baja, y el tiempo transcurrido.
 *  5. Detalles (notas), al final.
 *  Debajo, los historiales (HistorialPersona).
 *
 * El botón "Volver a ..." lo dibuja MigasAdmin (App.jsx), debajo de las migas:
 * vuelve a Personas, o a la pantalla de la que se llegó si el enlace trae
 * ?volver=superadmins o ?volver=grupos (ver lib/backOrigin.js). La foto se arma con lib/profileImage.js (igual que el menú lateral).
 *
 * Todo el texto va alineado a la izquierda, también los títulos de sección.
 * La tarjeta "Acceso a la aplicación" (PersonAccess) va antes del historial.
 *
 * SEGURIDAD: el chequeo de abajo solo oculta la pantalla. El backend responde
 * igual a una persona inexistente que a una de otra congregación.
 */

import { useContext, useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { Loader2, Pencil, Phone } from "lucide-react";
import { AppContext } from "../context/AppContext";
import Tarjeta from "../components/ui/Tarjeta";
import Boton from "../components/ui/Boton";
import GrupoBotones from "../components/ui/GrupoBotones";
import Etiqueta from "../components/ui/Etiqueta";
import TituloSeccion from "../components/ui/TituloSeccion";
import HistorialPersona from "../components/personas/HistorialPersona";
import BajaReactivarPersona from "../components/personas/BajaReactivarPersona";
import PersonAccess from "../components/personas/PersonAccess";
import { ROLES } from "../config/personasConfig";
import { fechaCorta, hoyISO, textoDuracion } from "../lib/fechas";
import { backQuery } from "../lib/backOrigin";
import { profileImageUrl } from "../lib/profileImage";

// Una fila "etiqueta / valor" dentro de un bloque, todo a la izquierda:
// en el celular el rótulo va arriba del valor; en pantallas anchas, en dos
// columnas alineadas.
function Fila({ etiqueta, children }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 text-start sm:grid sm:grid-cols-[12rem_1fr] sm:items-baseline sm:gap-4">
      <dt className="text-sm text-jw-text-main opacity-60">{etiqueta}</dt>
      <dd className="text-sm font-medium text-jw-text-main min-w-0 break-words">
        {children}
      </dd>
    </div>
  );
}

// Tarjeta con título de sección a la izquierda y filas separadas por una línea fina.
function Bloque({ titulo, children }) {
  return (
    <Tarjeta>
      <TituloSeccion alinear="inicio">{titulo}</TituloSeccion>
      <dl className="mt-1 divide-y divide-jw-border">{children}</dl>
    </Tarjeta>
  );
}

function FichaPersonaPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { search } = useLocation();
  // Si se llegó desde otra pantalla (?volver=...), se arrastra hasta "Editar".
  const sufijoVolver = backQuery(search);
  const { permisos } = useContext(AppContext);
  const autorizado =
    permisos.cargado &&
    (permisos.es_superadmin || permisos.es_encargado_general);

  // `id` dice a qué persona pertenecen los datos (si no coincide, está cargando).
  const [datos, setDatos] = useState({
    id: "",
    ficha: null,
    historial: null,
    error: "",
  });
  // Después de una baja o reactivación se vuelve a pedir la ficha.
  const [recarga, setRecarga] = useState(0);
  const [mensaje, setMensaje] = useState("");
  const clave = `${id}:${recarga}`;
  const cargando = datos.id !== clave;

  useEffect(() => {
    if (!autorizado) return;
    const control = new AbortController();
    const opciones = { params: { id }, signal: control.signal };

    Promise.all([
      axios.get("/api/personas/ficha", opciones),
      axios.get("/api/personas/historial", opciones),
    ])
      .then(([f, h]) => {
        setDatos({ id: clave, ficha: f.data, historial: h.data, error: "" });
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        const detalle =
          typeof err.response?.data === "string" ? err.response.data : "";
        setDatos({
          id: clave,
          ficha: null,
          historial: null,
          error: detalle || t("per_error_ficha", "No se pudo cargar la persona."),
        });
      });

    return () => control.abort();
  }, [autorizado, id, clave, t]);

  if (!permisos.cargado) {
    return (
      <div className="flex justify-center py-16" role="status">
        <Loader2 className="w-6 h-6 animate-spin text-jw-accent" />
      </div>
    );
  }
  if (!autorizado) {
    return <Navigate to="/" replace />;
  }

  if (cargando) {
    return (
      <div className="max-w-3xl mx-auto p-6 space-y-6 text-start">
        <div className="flex justify-center py-10" role="status">
          <Loader2 className="w-5 h-5 animate-spin text-jw-accent" />
        </div>
      </div>
    );
  }

  if (datos.error) {
    return (
      <div className="max-w-3xl mx-auto p-6 space-y-6 text-start">
        <p className="text-sm text-jw-text-main border border-red-500/50 bg-red-500/10 rounded-xl px-3 py-2">
          {datos.error}
        </p>
      </div>
    );
  }

  const p = datos.ficha;
  const deBaja = p.estado === "BAJA";
  const rol = ROLES[p.rol_app];
  const mostrarCargo = !!rol && p.rol_app !== "publicador";
  const sinFecha = t("per_sin_fecha", "sin fecha");

  const condicionTexto =
    p.condicion === "A"
      ? t("per_activo", "Activo")
      : p.condicion === "I"
        ? t("per_inactivo", "Inactivo")
        : t("per_sin_condicion_dato", "Sin condición");
  const condicionTono =
    p.condicion === "A" ? "ok" : p.condicion === "I" ? "aviso" : "neutro";

  // Teléfono: si tiene código de país ("+54 ..."), es un enlace para llamar.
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

  // Tiempo en alta: de la fecha de alta a la de baja (o a hoy si sigue en alta).
  const tiempoAlta = textoDuracion(
    p.fecha_alta,
    deBaja ? p.fecha_baja : hoyISO(),
    t,
  );

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6 text-start">
      {mensaje && (
        <p
          role="status"
          className="text-sm text-jw-text-main border border-green-600/40 bg-green-600/10 rounded-xl px-3 py-2"
        >
          {mensaje}
        </p>
      )}

      {/* 1. Identidad */}
      <Tarjeta className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
        <div className="flex items-center gap-4 min-w-0 sm:flex-1">
          <div className="w-20 h-20 rounded-full overflow-hidden bg-jw-body border border-jw-border flex items-center justify-center text-xl text-jw-text-main shrink-0">
            {p.foto_url ? (
              <img
                src={profileImageUrl(p.foto_url, 200)}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              `${p.apellido?.[0] || ""}${p.nombre?.[0] || ""}`.toUpperCase()
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-jw-text-main opacity-60 tabular-nums">
              {t("per_id", "ID")} {p.id}
            </p>
            <h1 className="text-2xl font-semibold text-jw-text-main break-words">
              {p.apellido} {p.nombre}
            </h1>
            <div className="flex flex-wrap gap-1 mt-2">
              <Etiqueta tono={deBaja ? "aviso" : "ok"}>
                {deBaja ? t("per_baja", "Baja") : t("per_alta", "Alta")}
              </Etiqueta>
              <Etiqueta tono={condicionTono}>{condicionTexto}</Etiqueta>
            </div>
          </div>
        </div>
        <GrupoBotones className="sm:shrink-0">
          <Boton
            variante="suave"
            icono={Pencil}
            className="shrink-0"
            onClick={() => navigate(`/personas/${id}/editar${sufijoVolver}`)}
          >
            {t("per_editar_boton", "Editar")}
          </Boton>
          <BajaReactivarPersona
            persona={p}
            onListo={(texto) => {
              setMensaje(texto);
              setRecarga((r) => r + 1);
            }}
          />
        </GrupoBotones>
      </Tarjeta>

      {/* 2. Contacto */}
      <Bloque titulo={t("per_contacto", "Contacto")}>
        {hayContacto ? (
          <>
            {telefono && (
              <Fila etiqueta={t("per_telefono", "Teléfono")}>
                {hrefTelefono ? (
                  <a
                    href={hrefTelefono}
                    dir="ltr"
                    aria-label={`${t("per_llamar", "Llamar")} ${telefono}`}
                    className="inline-flex items-center gap-1.5 underline underline-offset-4 decoration-jw-border hover:decoration-current"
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
                  className="underline underline-offset-4 decoration-jw-border hover:decoration-current"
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
          </>
        ) : (
          <p className="py-2.5 text-sm text-jw-text-main opacity-60">
            {t("per_sin_contacto", "Sin datos de contacto.")}
          </p>
        )}
      </Bloque>

      {/* 3. Situación: 1, 2 y 3; después cargo, grupo y condición */}
      <Bloque titulo={t("per_s_situacion_ficha", "Situación")}>
        <Fila etiqueta={t("per_f_sit1", "Situación 1")}>
          {p.situacion_1 || "—"}
        </Fila>
        {p.situacion_2 && (
          <Fila etiqueta={t("per_f_sit2", "Situación 2")}>{p.situacion_2}</Fila>
        )}
        {p.situacion_3 && (
          <Fila etiqueta={t("per_f_sit3", "Situación 3")}>{p.situacion_3}</Fila>
        )}
        {mostrarCargo && (
          <Fila etiqueta={t("per_cargo_app", "Cargo en la aplicación")}>
            {t(rol[0], rol[1])}
          </Fila>
        )}
        <Fila etiqueta={t("per_f_grupo", "Grupo")}>
          {p.grupo != null
            ? `${t("per_grupo", "Grupo")} ${p.grupo}`
            : t("per_sin_grupo", "Sin grupo")}
        </Fila>
        <Fila etiqueta={t("per_f_condicion", "Condición")}>
          {condicionTexto}
        </Fila>
      </Bloque>

      {/* 4. Registro */}
      <Bloque titulo={t("per_s_registro", "Registro")}>
        <Fila etiqueta={t("per_fecha_alta", "Fecha de alta")}>
          {fechaCorta(p.fecha_alta, sinFecha)}
        </Fila>
        {deBaja && (
          <Fila etiqueta={t("per_fecha_baja", "Fecha de baja")}>
            {fechaCorta(p.fecha_baja, sinFecha)}
          </Fila>
        )}
        {tiempoAlta && (
          <Fila
            etiqueta={
              deBaja
                ? t("per_tiempo_alta", "Tiempo de alta")
                : t("per_antiguedad", "Antigüedad")
            }
          >
            {tiempoAlta}
          </Fila>
        )}
      </Bloque>

      {/* 5. Detalles, al final */}
      {p.detalles && (
        <Tarjeta>
          <TituloSeccion alinear="inicio">{t("per_detalles", "Detalles")}</TituloSeccion>
          <p className="mt-3 text-sm text-jw-text-main whitespace-pre-line break-words">
            {p.detalles}
          </p>
        </Tarjeta>
      )}

      {/* 6. Acceso: cuenta, código y bloqueo */}
      <PersonAccess key={clave} persona={p} sufijo={sufijoVolver} />

      <HistorialPersona historial={datos.historial} />
    </div>
  );
}

export default FichaPersonaPage;
