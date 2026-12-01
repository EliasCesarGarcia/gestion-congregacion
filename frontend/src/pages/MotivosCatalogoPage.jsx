/**
 * ARCHIVO: MotivosCatalogoPage.jsx
 * UBICACIÓN: frontend/src/pages/MotivosCatalogoPage.jsx
 * DESCRIPCIÓN: Panel del catálogo único de motivos de personas y cargos.
 * Ruta: /admin/catalogo-motivos. SOLO la ve el superadmin.
 *
 * Un motivo existe una sola vez y dice en qué listas se ofrece (sus "usos":
 * alta de persona, baja de persona, cambio de grupo, alta de cargo y baja de
 * cargo). Desde acá se puede activar o desactivar un uso, cambiar su orden,
 * renombrar un motivo, agregarle un uso y crear un motivo nuevo.
 *
 * La pantalla está dividida en piezas (carpeta components/motivos/):
 *  - usos.js            constantes y cálculos compartidos
 *  - FilaUso.jsx        una fila de uso (con su Interruptor de estado)
 *  - TarjetaMotivo.jsx  la tarjeta de un motivo
 *  - DialogoMotivo.jsx  la ventana de confirmación de cada acción
 * Esta página solo pide el catálogo, filtra y arma el conjunto.
 *
 * Backend (solo superadmin): GET /api/admin/catalogo-motivos
 *   -> { motivos: [{ id, nombre, usos: [{ uso, activo, orden }] }] }
 * Las escrituras las hace DialogoMotivo. Los errores llegan como texto plano.
 *
 * P4 (sistema de diseño):
 *  - Encabezado (título, descripción, "Nuevo motivo" y notas) en EncabezadoPagina.
 *  - Filtros en su propia tarjeta, que en pantallas desde "sm" se queda fija
 *    arriba al desplazar (en celular no, para no ocupar la pantalla). Va
 *    pegada a la barra superior (top-16, igual que su alto) sobre una franja
 *    de ancho completo que DESENFOCA lo que pasa por detrás, y la tarjeta tiene
 *    otro color (tinte del acento, jw-hover) y sombra, para que no se confunda
 *    con las tarjetas de los motivos. Con "reducir transparencia" la franja
 *    es sólida.
 *  - El aviso de éxito flota arriba, es sólido y se cierra solo a los 6 s.
 *  - Sin resultados: estado vacío con ícono y una acción.
 *
 * SEGURIDAD: el chequeo de abajo solo oculta la pantalla. El backend devuelve
 * 403 a quien no sea superadmin.
 */

import { useContext, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { ListChecks, Loader2, Plus, SearchX, X } from "lucide-react";
import { AppContext } from "../context/AppContext";
import Aviso from "../components/ui/Aviso";
import Boton from "../components/ui/Boton";
import EncabezadoPagina from "../components/ui/EncabezadoPagina";
import Tarjeta from "../components/ui/Tarjeta";
import { CampoSelect, CampoTexto } from "../components/ui/Campo";
import DialogoMotivo from "../components/motivos/DialogoMotivo";
import TarjetaMotivo from "../components/motivos/TarjetaMotivo";
import { USOS, posicionUso, sinTildes } from "../components/motivos/usos";
import { textoError } from "../lib/gruposApi";

const SEGUNDOS_AVISO = 6;

function MotivosCatalogoPage() {
  const { t } = useTranslation();
  const { permisos } = useContext(AppContext);
  const autorizado = permisos.cargado && !!permisos.es_superadmin;

  // --- Catálogo. `recarga` vuelve a pedirlo después de cada cambio; mientras
  // se vuelve a pedir se sigue viendo la lista anterior. ---
  const [datos, setDatos] = useState({ data: null, error: "" });
  const [recarga, setRecarga] = useState(0);
  const [aviso, setAviso] = useState("");

  // --- Filtros ---
  const [busqueda, setBusqueda] = useState("");
  const [filtroUso, setFiltroUso] = useState("");

  // --- Ventana abierta: { tipo, motivo, uso } o null ---
  const [dialogo, setDialogo] = useState(null);

  useEffect(() => {
    if (!autorizado) return;
    const control = new AbortController();
    axios
      .get("/api/admin/catalogo-motivos", { signal: control.signal })
      .then(({ data }) => {
        setDatos({
          data: Array.isArray(data.motivos) ? data.motivos : [],
          error: "",
        });
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setDatos((d) => ({
          ...d,
          error: textoError(
            err,
            t("mc_error_lista", "No se pudo cargar el catálogo de motivos."),
          ),
        }));
      });
    return () => control.abort();
  }, [autorizado, recarga, t]);

  // El aviso de éxito se cierra solo.
  useEffect(() => {
    if (!aviso) return;
    const id = setTimeout(() => setAviso(""), SEGUNDOS_AVISO * 1000);
    return () => clearTimeout(id);
  }, [aviso]);

  if (!permisos.cargado) {
    return (
      <div className="flex justify-center py-16">
        <Tarjeta
          className="w-fit"
          role="status"
          aria-label={t("mc_cargando", "Cargando…")}
        >
          <Loader2
            className="w-6 h-6 animate-spin text-jw-foco"
            aria-hidden="true"
          />
        </Tarjeta>
      </div>
    );
  }
  if (!autorizado) {
    return <Navigate to="/" replace />;
  }

  const motivos = datos.data || [];
  const cargando = datos.data === null && !datos.error;

  // --- Lista visible: por nombre y por uso. Con un uso elegido, cada motivo
  // muestra solo la fila de ese uso. ---
  const q = sinTildes(busqueda);
  const hayFiltros = !!q || !!filtroUso;
  const visibles = motivos
    .filter(
      (m) =>
        (!q || sinTildes(m.nombre).includes(q)) &&
        (!filtroUso || m.usos.some((u) => u.uso === filtroUso)),
    )
    .map((m) => ({
      motivo: m,
      filas: m.usos
        .filter((u) => !filtroUso || u.uso === filtroUso)
        .slice()
        .sort((a, b) => posicionUso(a.uso) - posicionUso(b.uso)),
    }));

  const limpiarFiltros = () => {
    setBusqueda("");
    setFiltroUso("");
  };

  const abrir = (tipo, motivo = null, uso = null) => {
    setAviso("");
    setDialogo({ tipo, motivo, uso });
  };

  const alGuardar = (mensaje) => {
    setDialogo(null);
    setAviso(mensaje);
    setRecarga((r) => r + 1);
  };

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6 text-start">
      <EncabezadoPagina
        icono={ListChecks}
        titulo={t("mc_titulo", "Motivos de personas y cargos")}
        descripcion={t(
          "mc_subtitulo",
          "Cada motivo existe una sola vez y se ofrece en las listas donde esté activo. Desactivar un uso lo saca de esa lista; el historial conserva el texto con que se usó.",
        )}
        acciones={
          <Boton icono={Plus} onClick={() => abrir("nuevo")}>
            {t("mc_nuevo", "Nuevo motivo")}
          </Boton>
        }
      >
        <div className="space-y-1">
          <p className="text-xs text-jw-texto-suave">
            {t(
              "mc_ayuda_filtro",
              "Con un uso elegido se ve solo la fila de ese uso en cada motivo.",
            )}
          </p>
          <p className="text-xs text-jw-texto-suave">
            {t(
              "mc_nota_cargos",
              "En los usos de cargos la lista sale siempre en orden alfabético, por eso no tienen número de orden.",
            )}
          </p>
        </div>
      </EncabezadoPagina>

      {/* Filtros: barra fija (desde "sm") pegada a la barra superior, sobre una
          franja que desenfoca lo que pasa por detrás */}
      <div className="sm:sticky sm:top-16 z-20 -mx-4 px-4 py-2 sm:-mx-6 sm:px-6 sm:backdrop-blur-lg sm:bg-jw-body/55 [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none [@media(prefers-reduced-transparency:reduce)]:bg-jw-body">
      <section className="rounded-tarjeta border border-jw-foco/40 bg-jw-hover p-4 text-start text-jw-text-main shadow-flotante">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <CampoTexto
            id="mc-buscar"
            label={t("mc_buscar", "Buscar por nombre")}
            type="search"
            autoComplete="off"
            placeholder={t("mc_ph_buscar", "Ej.: Reemplazo")}
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          <CampoSelect
            id="mc-filtro-uso"
            label={t("mc_filtrar_uso", "Mostrar solo un uso")}
            value={filtroUso}
            onChange={(e) => setFiltroUso(e.target.value)}
          >
            <option value="">{t("mc_todos_usos", "Todos los usos")}</option>
            {USOS.map((u) => (
              <option key={u.id} value={u.id}>
                {t(u.clave, u.texto)}
              </option>
            ))}
          </CampoSelect>
          {datos.data && (
            <p
              className="text-sm font-medium text-jw-text-main whitespace-nowrap sm:pb-2"
              role="status"
            >
              {t("mc_cantidad", {
                count: visibles.length,
                defaultValue_one: "{{count}} motivo",
                defaultValue_other: "{{count}} motivos",
              })}
            </p>
          )}
        </div>
      </section>
      </div>

      {/* Aviso de éxito: flota debajo de la barra superior y se cierra solo */}
      {aviso && (
        <div className="pointer-events-none fixed inset-x-4 top-20 z-40 mx-auto max-w-5xl">
          <Aviso tono="ok" className="pointer-events-auto shadow-flotante">
            {aviso}
          </Aviso>
        </div>
      )}

      {cargando && (
        <div className="flex justify-center py-6">
          <Tarjeta
            className="w-fit"
            role="status"
            aria-label={t("mc_cargando", "Cargando…")}
          >
            <Loader2
              className="w-5 h-5 animate-spin text-jw-foco"
              aria-hidden="true"
            />
          </Tarjeta>
        </div>
      )}

      {datos.error && <Aviso tono="error">{datos.error}</Aviso>}

      {datos.data && (
        <>
          {visibles.length === 0 && (
            <Tarjeta className="flex flex-col items-start gap-3">
              <span className="inline-flex size-11 items-center justify-center rounded-control bg-jw-fondo-campo text-jw-texto-suave">
                <SearchX className="w-6 h-6" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-jw-text-main">
                  {hayFiltros
                    ? t("mc_sin_resultados", "No hay motivos que coincidan.")
                    : t(
                        "mc_vacio",
                        "Todavía no hay motivos en el catálogo.",
                      )}
                </p>
                <p className="text-sm text-jw-texto-suave">
                  {hayFiltros
                    ? t(
                        "mc_sin_resultados_ayuda",
                        "Pruebe con otro nombre o muestre todos los usos.",
                      )
                    : t(
                        "mc_vacio_ayuda",
                        "Cree el primero y elija en qué listas se ofrece.",
                      )}
                </p>
              </div>
              {hayFiltros ? (
                <Boton variante="suave" icono={X} onClick={limpiarFiltros}>
                  {t("mc_limpiar_filtros", "Limpiar filtros")}
                </Boton>
              ) : (
                <Boton icono={Plus} onClick={() => abrir("nuevo")}>
                  {t("mc_nuevo", "Nuevo motivo")}
                </Boton>
              )}
            </Tarjeta>
          )}

          <div className="space-y-4">
            {visibles.map(({ motivo, filas }) => (
              <TarjetaMotivo
                key={motivo.id}
                motivo={motivo}
                filas={filas}
                ocupado={!!dialogo}
                onRenombrar={(m) => abrir("renombrar", m)}
                onAgregarUso={(m) => abrir("agregar-uso", m)}
                onActivo={(m, u) => abrir("activo", m, u)}
                onOrden={(m, u) => abrir("orden", m, u)}
              />
            ))}
          </div>
        </>
      )}

      {dialogo && (
        <DialogoMotivo
          dialogo={dialogo}
          motivos={motivos}
          onCerrar={() => setDialogo(null)}
          onGuardado={alGuardar}
        />
      )}
    </div>
  );
}

export default MotivosCatalogoPage;
