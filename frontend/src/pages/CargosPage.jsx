/**
 * ARCHIVO: CargosPage.jsx
 * UBICACIÓN: frontend/src/pages/CargosPage.jsx
 * DESCRIPCIÓN: Cargos de una congregación: coordinador, secretario y servicio.
 * Ruta: /admin/cargos. La ven el superadmin y quien hoy es coordinador,
 * secretario o servicio (T4).
 *
 * Muestra los tres cargos de la congregación elegida (titular, contacto,
 * Desde, Hasta y tiempo en el cargo), avisa si alguno está vacante, permite
 * cambiarlos con el botón "Cambiar cargos" (componente CambiarCargos),
 * cargar un período pasado y cerrado, como un interino (componente
 * CargarPeriodoAnterior), y muestra el historial de cada cargo (componente
 * HistorialCargo) con un botón "Corregir" en cada período (CorregirCargo).
 *
 * CONGREGACIÓN: el SUPERADMIN ve un selector que arranca en `?congregacion=` o,
 * si no viene, en la suya; muestra todas (habilitadas o no). Los ancianos
 * (coordinador, secretario y servicio) NO ven selector: entran directo a SU
 * congregación (se muestra su nombre) y el servidor ignora cualquier otra.
 * Nunca se mezclan congregaciones: todo lo que se ve es de la elegida.
 *
 * Backend: GET /api/admin/cargos?congregacion_id= -> { congregacion_id,
 * completos, cargos: [{ rol, titular, historial }] }. Siempre vienen los tres
 * cargos; `titular` es null si el cargo está vacante. Las fechas llegan como
 * "AAAA-MM-DD HH:MM" (UTC): se muestra solo el día.
 *
 * Diseño: todo el texto a la izquierda (solo los títulos van centrados);
 * "Desde" y "Hasta" en bloques separados y siempre en el mismo lugar; el
 * tiempo en el cargo siempre visible. Las tres tarjetas van en columnas en
 * pantallas grandes y apiladas en celular y tableta.
 *
 * DISEÑO (P4): encabezado con EncabezadoPagina (título, descripción, estado de
 * la congregación y selector), avisos con Aviso (fondo sólido) y textos sin
 * opacity-* (jw-texto-suave), para que todo se lea sobre la foto de cualquier
 * tema y horario.
 *
 * Nombre de la congregación (T4): bloque destacado y centrado con el nombre
 * grande y el número entre paréntesis. Solo el superadmin ve, debajo, el id de
 * la base de datos (sin paréntesis ni rótulo). Si se vuelve de "Nueva persona", muestra su aviso arriba.
 *
 * Migas (T4): "Gestión de personas › Cargos de la congregación" arriba.
 * "Cargar una persona nueva" abre /personas/nueva con ?volver=cargos para que
 * el botón de volver regrese a esta pantalla.
 *
 * SEGURIDAD: el chequeo de abajo solo oculta la pantalla. El backend devuelve
 * 403 a quien no sea superadmin ni coordinador, secretario o servicio, y a un
 * anciano que pida una congregación que no es la suya.
 */

import { useContext, useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { Landmark, Loader2, Phone, Plus } from "lucide-react";
import { AppContext } from "../context/AppContext";
import Boton from "../components/ui/Boton";
import Etiqueta from "../components/ui/Etiqueta";
import Aviso from "../components/ui/Aviso";
import EncabezadoPagina from "../components/ui/EncabezadoPagina";
import Migas from "../components/ui/Migas";
import { useRestaurarPosicion } from "../hooks/useRestaurarPosicion";
import LineaRotulada from "../components/ui/LineaRotulada";
import CambiarCargos from "../components/personas/CambiarCargos";
import CargarPeriodoAnterior from "../components/personas/CargarPeriodoAnterior";
import CorregirCargo from "../components/personas/CorregirCargo";
import HistorialCargo from "../components/personas/HistorialCargo";
import Tarjeta from "../components/ui/Tarjeta";
import TituloSeccion from "../components/ui/TituloSeccion";
import { CampoSelect } from "../components/ui/Campo";
import { ROLES } from "../config/personasConfig";
import { fechaCorta, hoyISO, textoDuracion } from "../lib/fechas";
import { textoError } from "../lib/gruposApi";

// Orden fijo de los cargos en pantalla.
const ORDEN_CARGOS = ["coordinador", "secretario", "servicio"];

// Un dato en su bloque: rótulo arriba, valor abajo. Siempre en el mismo lugar.
function Bloque({ rotulo, children, className = "" }) {
  return (
    <div
      className={`rounded-control border border-jw-borde-suave bg-jw-fondo-campo px-3 py-2 ${className}`}
    >
      <dt className="text-xs text-jw-texto-suave">{rotulo}</dt>
      <dd className="mt-0.5 text-sm font-medium text-jw-text-main break-words">
        {children}
      </dd>
    </div>
  );
}

// Una fecha de izquierda a derecha (también en idiomas RTL). Si no se conoce,
// se muestra "Sin fecha" en un tono más suave (sin transparencia).
function Fecha({ valor }) {
  const { t } = useTranslation();
  if (!valor) {
    return (
      <span className="text-jw-texto-suave">{t("per_sin_fecha", "Sin fecha")}</span>
    );
  }
  return (
    <span dir="ltr" className="inline-block tabular-nums whitespace-nowrap">
      {fechaCorta(valor)}
    </span>
  );
}

// Tarjeta de un cargo: titular y contacto, Desde / Hasta y tiempo en el cargo.
function TarjetaCargo({ cargo }) {
  const { t } = useTranslation();
  const rol = ROLES[cargo.rol];
  const nombreRol = rol ? t(rol[0], rol[1]) : cargo.rol;
  const p = cargo.titular;

  return (
    <Tarjeta className="flex flex-col gap-4">
      <TituloSeccion>{nombreRol}</TituloSeccion>

      {!p ? (
        <div className="space-y-2">
          <Etiqueta tono="aviso">{t("car_vacante", "Vacante")}</Etiqueta>
          <p className="text-sm text-jw-texto-suave">
            {t(
              "car_vacante_msg",
              "Este cargo no tiene titular. La congregación no se puede habilitar hasta cubrirlo.",
            )}
          </p>
        </div>
      ) : (
        <TitularCargo titular={p} />
      )}
    </Tarjeta>
  );
}

function TitularCargo({ titular: p }) {
  const { t } = useTranslation();

  // Teléfono: si tiene código de país ("+54 ..."), es un enlace para llamar.
  const telefono = p.contacto || "";
  const hrefTelefono = telefono.startsWith("+")
    ? `tel:+${telefono.replace(/\D/g, "")}`
    : "";

  // Vigente: se cuenta hasta hoy.
  const tiempo = textoDuracion(
    p.fecha_inicio,
    p.vigente === false ? p.fecha_fin : hoyISO(),
    t,
  );

  return (
    <>
      <div className="min-w-0">
        <p className="text-base font-semibold text-jw-text-main break-words">
          {p.apellido} {p.nombre}
        </p>
        <p className="mt-1 text-sm text-jw-text-main">
          {telefono ? (
            hrefTelefono ? (
              <a
                href={hrefTelefono}
                dir="ltr"
                aria-label={`${t("per_llamar", "Llamar")} ${telefono}`}
                className="inline-flex items-center gap-1.5 underline underline-offset-4 decoration-jw-border hover:decoration-current"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {telefono}
              </a>
            ) : (
              <span dir="ltr">{telefono}</span>
            )
          ) : (
            <span className="text-jw-texto-suave">
              {t("car_sin_contacto", "Sin contacto cargado")}
            </span>
          )}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <Bloque rotulo={t("per_h_desde", "Desde")}>
          <Fecha valor={p.fecha_inicio} />
        </Bloque>
        <Bloque rotulo={t("per_h_hasta", "Hasta")}>
          {p.fecha_fin ? <Fecha valor={p.fecha_fin} /> : <span aria-hidden="true">—</span>}
        </Bloque>
        <Bloque
          rotulo={t("car_tiempo_cargo", "Tiempo en el cargo")}
          className="col-span-2"
        >
          {tiempo ? (
            <>
              {tiempo}
              <span className="block text-xs font-normal text-jw-texto-suave">
                {t("per_hasta_hoy", "hasta hoy")}
              </span>
            </>
          ) : (
            <span aria-hidden="true">—</span>
          )}
        </Bloque>
      </dl>

      {(p.motivo_inicio || p.detalles_inicio) && (
        <div className="space-y-0.5 text-xs text-jw-text-main">
          {p.motivo_inicio && (
            <p className="break-words">
              <LineaRotulada rotulo={t("per_motivo_alta", "Motivo de alta")}>
                {p.motivo_inicio}
              </LineaRotulada>
            </p>
          )}
          {p.detalles_inicio && (
            <p className="break-words">
              <LineaRotulada
                rotulo={t("per_detalles_alta", "Detalles del alta")}
              >
                {p.detalles_inicio}
              </LineaRotulada>
            </p>
          )}
        </div>
      )}
    </>
  );
}

function CargosPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { permisos, user } = useContext(AppContext);
  const esSuper = !!permisos.es_superadmin;
  const autorizado =
    permisos.cargado && (esSuper || !!permisos.es_encargado_general);

  // --- Congregación ---
  // El superadmin elige (arranca en `?congregacion=` o en la suya). Los demás
  // trabajan siempre con la suya, sin selector.
  const [congregaciones, setCongregaciones] = useState([]);
  const [errorCong, setErrorCong] = useState(false);
  const [congregacionElegida, setCongregacionElegida] = useState(
    params.get("congregacion") || user?.congregacion_id || "",
  );
  const congregacionId = esSuper
    ? congregacionElegida
    : user?.congregacion_id || "";
  const listo = autorizado && congregacionId !== "";

  // --- Cargos. `clave` dice a qué pedido pertenecen los datos (si no
  // coincide con el actual, se está cargando). Después de un cambio o de una
  // corrección se vuelve a pedir sumando 1 a `recarga`. ---
  const [datos, setDatos] = useState({ clave: "", data: null, error: "" });
  const [recarga, setRecarga] = useState(0);
  // Si se vuelve de "Nueva persona", llega un aviso en el estado de la navegación.
  const [mensaje, setMensaje] = useState(() => location.state?.aviso || "");
  // Período que se está corrigiendo: { rol, fila } o null.
  const [corrigiendo, setCorrigiendo] = useState(null);
  const clave = `${congregacionId}:${recarga}`;
  const cargando = listo && datos.clave !== clave;

  // El aviso que llegó con la navegación se muestra una vez: se borra del
  // historial para que no reaparezca al recargar la página.
  useEffect(() => {
    if (location.state?.aviso) {
      navigate(
        { pathname: location.pathname, search: location.search },
        { replace: true, state: null },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lista de congregaciones para el selector (solo el superadmin; todas,
  // habilitadas o no). Si la sesión no trae congregación, se elige la primera.
  useEffect(() => {
    if (!autorizado || !esSuper) return;
    const control = new AbortController();
    axios
      .get("/api/admin/congregaciones", {
        params: { q: "", estado: "todas", page: 1, limit: 100 },
        signal: control.signal,
      })
      .then(({ data }) => {
        const filas = Array.isArray(data.congregaciones)
          ? data.congregaciones
          : [];
        setCongregaciones(filas);
        setErrorCong(false);
        setCongregacionElegida((actual) => actual || filas[0]?.id || "");
      })
      .catch((err) => {
        if (!axios.isCancel(err)) setErrorCong(true);
      });
    return () => control.abort();
  }, [autorizado, esSuper]);

  // Los tres cargos de la congregación elegida; el pedido viejo se cancela.
  useEffect(() => {
    if (!listo) return;
    const control = new AbortController();
    axios
      .get("/api/admin/cargos", {
        params: { congregacion_id: congregacionId },
        signal: control.signal,
      })
      .then(({ data }) => {
        setDatos({ clave, data, error: "" });
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setDatos({
          clave,
          data: null,
          error: textoError(
            err,
            t("car_error", "No se pudieron cargar los cargos."),
          ),
        });
      });
    return () => control.abort();
  }, [listo, congregacionId, clave, t]);

  // Al volver de "Nueva persona", vuelve al lugar donde estaba el botón.
  useRestaurarPosicion("scroll:cargos", !cargando && !datos.error && !!datos.data);

  if (!permisos.cargado) {
    return (
      <div className="flex justify-center py-16" role="status">
        <Tarjeta className="w-fit">
          <Loader2 className="w-6 h-6 animate-spin text-jw-foco" />
        </Tarjeta>
      </div>
    );
  }
  if (!autorizado) {
    return <Navigate to="/" replace />;
  }

  const elegida = congregaciones.find((c) => c.id === congregacionId);
  const nombreCong =
    elegida?.nombre ||
    (congregacionId === user?.congregacion_id ? user?.congregacion_nombre : "") ||
    "";

  const numeroCong =
    elegida?.numero_congregacion ||
    (congregacionId === user?.congregacion_id ? user?.numero_congregacion : "") ||
    "";

  const data = !cargando && !datos.error ? datos.data : null;
  const cargos = ORDEN_CARGOS.map(
    (rol) =>
      (data?.cargos || []).find((c) => c.rol === rol) || {
        rol,
        titular: null,
        historial: [],
      },
  );
  const completos = !!data?.completos;

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6 text-start">
      <Migas
        items={[
          { label: t("nav_group_personas", "Gestión de personas") },
          { label: t("car_titulo", "Cargos de la congregación") },
        ]}
      />

      <EncabezadoPagina
        icono={Landmark}
        titulo={t("car_titulo", "Cargos de la congregación")}
        descripcion={t(
          "car_subtitulo",
          "Coordinador, secretario y servicio. Una congregación solo se habilita con los tres cubiertos.",
        )}
      >
        {nombreCong && (
          <div className="mx-auto w-full max-w-md rounded-control border border-jw-borde-suave bg-jw-fondo-campo px-4 py-3 text-center">
            <p className="text-xl font-semibold leading-tight text-jw-text-main break-words">
              {nombreCong}
              {numeroCong && (
                <span dir="ltr" className="ms-2 font-medium text-jw-texto-suave">
                  ({numeroCong})
                </span>
              )}
            </p>
            {esSuper && congregacionId && (
              <p
                dir="ltr"
                className="mt-1 text-xs text-jw-texto-suave break-all tabular-nums"
              >
                {congregacionId}
              </p>
            )}
          </div>
        )}
        {elegida && (
          <div className="flex justify-center">
            <Etiqueta tono={elegida.activa ? "ok" : "neutro"}>
              {elegida.activa
                ? t("cong_estado_habil", "Habilitada")
                : t("cong_estado_deshab", "Deshabilitada")}
            </Etiqueta>
          </div>
        )}
        {esSuper && (
        <div className="mx-auto w-full max-w-sm">
          <CampoSelect
            id="car-congregacion"
            label={t("per_congregacion", "Congregación")}
            value={congregacionId}
            onChange={(e) => {
              setCongregacionElegida(e.target.value);
              setMensaje("");
              setCorrigiendo(null);
            }}
            error={
              errorCong
                ? t(
                    "per_error_congregaciones",
                    "No se pudo cargar la lista de congregaciones.",
                  )
                : undefined
            }
          >
            {congregaciones.length === 0 && congregacionId && (
              <option value={congregacionId}>
                {nombreCong || congregacionId}
              </option>
            )}
            {congregaciones.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
                {c.numero_congregacion ? ` (${c.numero_congregacion})` : ""}
              </option>
            ))}
          </CampoSelect>
        </div>
        )}
      </EncabezadoPagina>

      {mensaje && (
        <Aviso tono="ok">{mensaje}</Aviso>
      )}

      {cargando && (
        <div className="flex justify-center py-10" role="status">
          <Tarjeta className="w-fit">
            <Loader2 className="w-5 h-5 animate-spin text-jw-foco" />
          </Tarjeta>
        </div>
      )}

      {!cargando && datos.error && (
        <Aviso tono="error">{datos.error}</Aviso>
      )}

      {data && (
        <>
          {completos ? (
            <Aviso tono="ok">
              {t("car_completos", "Los tres cargos están cubiertos.")}
            </Aviso>
          ) : (
            <Aviso tono="aviso">
              {t(
                "car_incompletos",
                "Falta cubrir uno o más cargos. La congregación no se puede habilitar hasta tener coordinador, secretario y servicio.",
              )}
            </Aviso>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {cargos.map((c) => (
              <TarjetaCargo key={c.rol} cargo={c} />
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <CambiarCargos
              congregacionId={congregacionId}
              cargos={cargos}
              onListo={(texto) => {
                setMensaje(texto);
                setRecarga((r) => r + 1);
              }}
            />
            <CargarPeriodoAnterior
              congregacionId={congregacionId}
              cargos={cargos}
              onListo={(texto) => {
                setMensaje(texto);
                setRecarga((r) => r + 1);
                // El aviso está arriba y el historial abajo: se sube para verlo.
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
            <Boton
              variante="suave"
              icono={Plus}
              onClick={() =>
                navigate(
                  `/personas/nueva?congregacion=${encodeURIComponent(congregacionId)}&volver=cargos`,
                )
              }
            >
              {t(
                "car_cargar_persona",
                "Cargar una persona nueva en esta congregación",
              )}
            </Boton>
          </div>

          {/* Historial de cada cargo, con "Corregir" en cada período */}
          <div className="space-y-4">
            {cargos.map((c) => (
              <HistorialCargo
                key={c.rol}
                cargo={c}
                onCorregir={(fila) => setCorrigiendo({ rol: c.rol, fila })}
              />
            ))}
          </div>

          {corrigiendo && (
            <CorregirCargo
              key={corrigiendo.fila.id}
              rol={corrigiendo.rol}
              fila={corrigiendo.fila}
              onCerrar={() => setCorrigiendo(null)}
              onListo={(texto) => {
                setCorrigiendo(null);
                setMensaje(texto);
                setRecarga((r) => r + 1);
                // El aviso está arriba y el historial abajo: se sube para verlo.
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

export default CargosPage;
