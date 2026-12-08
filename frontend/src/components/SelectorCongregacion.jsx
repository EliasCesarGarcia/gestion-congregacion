/**
 * ARCHIVO: SelectorCongregacion.jsx
 * UBICACIÓN: frontend/src/components/SelectorCongregacion.jsx
 * DESCRIPCIÓN: Selector de congregación CON BÚSQUEDA, para el superadmin
 * (usa GET /api/admin/congregaciones, que solo él puede pedir). Se escribe y la
 * lista se filtra en el servidor: por texto incluido en cualquier parte (no solo
 * la primera letra), sin importar mayúsculas ni tildes, en nombre, número,
 * ciudad, provincia o estado y país, y por el inicio del id de la base (por si
 * se pega uno desde soporte; el id nunca se muestra en la lista).
 *
 * Pensado para muchas congregaciones: no las carga todas; pide 20 por vez y,
 * si hay más, avisa "Se muestran 20 de 134. Escribí para acotar.".
 *
 * Es un combobox accesible (patrón ARIA): flechas arriba y abajo para moverse,
 * Enter para elegir, Esc para cerrar, Tab para salir; los lectores de pantalla
 * anuncian la cantidad de resultados. Se ve igual que los demás campos
 * (fondo claro con tinte del tema, borde visible, foco del tema).
 *
 * Uso:
 *   <SelectorCongregacion
 *     id="car-congregacion"
 *     label={t("per_congregacion", "Congregación")}
 *     value={congregacionId}
 *     onChange={(id, congregacion) => { ... }}   // al elegir una opción
 *     onResolver={(congregacion) => { ... }}     // al averiguar los datos del id inicial
 *   />
 *
 * Props: id, label, value (id elegido o ""), onChange(id, congregacion),
 * onResolver(congregacion), etiquetaInicial (texto a mostrar mientras se
 * averigua el nombre de `value`), obligatorio, error, ayuda, disabled.
 *
 * Reglas: texto al inicio, textos con t("clave", "Español"), colores jw-*,
 * tamaños en rem, propiedades lógicas (ps-, pe-, start/end), 0,75 rem entre la
 * etiqueta y la caja (igual que Campo.jsx).
 */

import { useEffect, useId, useRef, useState } from "react";
import axios from "axios";
import { useTranslation } from "react-i18next";
import { AlertCircle, Check, ChevronsUpDown, Loader2 } from "lucide-react";

const LIMITE = 20;
const ESPERA_MS = 250;

// Mismas clases que los campos de Campo.jsx (con espacio para el ícono al final).
const CLASE_ENTRADA =
  "w-full min-h-10 bg-jw-campo-fondo text-jw-campo-texto placeholder:text-jw-campo-placeholder border rounded-control ps-3 pe-9 py-2 text-sm shadow-campo [color-scheme:light] outline-none transition-colors focus:ring-2 focus:ring-jw-foco/50 disabled:opacity-50";

const nombreConNumero = (c) =>
  c
    ? `${c.nombre}${c.numero_congregacion ? ` (${c.numero_congregacion})` : ""}`
    : "";

const lugarDe = (c) =>
  [c.ciudad, c.provincia_estado, c.pais].filter(Boolean).join(", ");

function SelectorCongregacion({
  id,
  label,
  value = "",
  onChange,
  onResolver,
  etiquetaInicial = "",
  obligatorio = false,
  error,
  ayuda,
  disabled = false,
}) {
  const { t } = useTranslation();
  const idLista = useId();
  const contenedor = useRef(null);

  const [abierto, setAbierto] = useState(false);
  const [consulta, setConsulta] = useState(""); // lo que se escribe
  const [consultaFirme, setConsultaFirme] = useState(""); // lo que se pide (con pausa)
  const [resultado, setResultado] = useState({
    clave: null,
    lista: [],
    total: 0,
    error: false,
  });
  const [activo, setActivo] = useState(-1);
  const [elegida, setElegida] = useState(null);

  // Siempre se llama a la versión más nueva de onResolver, sin reiniciar el efecto.
  const alResolver = useRef(onResolver);
  useEffect(() => {
    alResolver.current = onResolver;
  });

  // --- Datos de la congregación elegida (si solo se conoce su id) ---
  useEffect(() => {
    // Sin valor no hay nada que averiguar. Lo que haya quedado en `elegida` se
    // ignora: solo vale cuando su id coincide con `value` (ver etiquetaElegida).
    if (!value) return;
    if (elegida?.id === value) return;
    const control = new AbortController();
    axios
      .get("/api/admin/congregaciones", {
        params: { q: value, estado: "todas", page: 1, limit: 1 },
        signal: control.signal,
      })
      .then(({ data }) => {
        const c = (Array.isArray(data.congregaciones) ? data.congregaciones : [])[0];
        if (c && c.id === value) {
          setElegida(c);
          alResolver.current?.(c);
        }
      })
      .catch(() => {
        /* sin los datos extra, se muestra el texto inicial */
      });
    return () => control.abort();
  }, [value, elegida]);

  // --- Pausa al escribir: se pide al servidor 0,25 s después de la última tecla ---
  useEffect(() => {
    if (!abierto) return;
    const espera = setTimeout(
      () => setConsultaFirme(consulta),
      consulta === "" ? 0 : ESPERA_MS,
    );
    return () => clearTimeout(espera);
  }, [abierto, consulta]);

  // --- Búsqueda en el servidor ---
  useEffect(() => {
    if (!abierto) return;
    const control = new AbortController();
    axios
      .get("/api/admin/congregaciones", {
        params: { q: consultaFirme, estado: "todas", page: 1, limit: LIMITE },
        signal: control.signal,
      })
      .then(({ data }) => {
        const lista = Array.isArray(data.congregaciones) ? data.congregaciones : [];
        setResultado({
          clave: consultaFirme,
          lista,
          total: Number(data.total) || lista.length,
          error: false,
        });
        setActivo(-1);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setResultado({ clave: consultaFirme, lista: [], total: 0, error: true });
      });
    return () => control.abort();
  }, [abierto, consultaFirme]);

  // --- Clic afuera: cierra la lista ---
  useEffect(() => {
    if (!abierto) return;
    const alClicAfuera = (e) => {
      if (contenedor.current && !contenedor.current.contains(e.target)) {
        setAbierto(false);
      }
    };
    document.addEventListener("mousedown", alClicAfuera);
    return () => document.removeEventListener("mousedown", alClicAfuera);
  }, [abierto]);

  // --- La opción marcada con el teclado siempre queda a la vista ---
  useEffect(() => {
    if (activo < 0) return;
    document
      .getElementById(`${idLista}-op-${activo}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activo, idLista]);

  const { lista, total } = resultado;
  const buscando =
    abierto && (consulta !== consultaFirme || resultado.clave !== consultaFirme);

  const etiquetaElegida =
    nombreConNumero(elegida?.id === value ? elegida : null) ||
    (value ? etiquetaInicial : "");

  const abrir = () => {
    if (disabled || abierto) return;
    setConsulta("");
    setAbierto(true);
  };

  const elegir = (c) => {
    setElegida(c);
    setAbierto(false);
    setConsulta("");
    onChange?.(c.id, c);
  };

  const alTeclear = (e) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!abierto) abrir();
        else setActivo((i) => Math.min(i + 1, lista.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        if (abierto) setActivo((i) => Math.max(i - 1, 0));
        break;
      case "Enter":
        // Dentro de un formulario, Enter con la lista abierta no lo envía.
        if (abierto) {
          e.preventDefault();
          if (activo >= 0 && lista[activo]) elegir(lista[activo]);
        }
        break;
      case "Escape":
        if (abierto) {
          e.preventDefault();
          e.stopPropagation();
          setAbierto(false);
        }
        break;
      case "Tab":
        setAbierto(false);
        break;
      default:
    }
  };

  const mensajeEstado = (() => {
    if (resultado.error) {
      return t(
        "sc_error",
        "No se pudo cargar la lista de congregaciones.",
      );
    }
    if (buscando) return t("sc_buscando", "Buscando…");
    if (lista.length === 0) {
      return t("sc_sin_resultados", "No hay congregaciones que coincidan.");
    }
    if (total > lista.length) {
      return t("sc_mostrando", {
        defaultValue: "Se muestran {{n}} de {{total}}. Escribí para acotar.",
        n: lista.length,
        total,
      });
    }
    return t("sc_cantidad", {
      defaultValue: "{{n}} congregaciones",
      count: lista.length,
      n: lista.length,
    });
  })();

  return (
    <div ref={contenedor}>
      <label
        htmlFor={id}
        className="block text-xs font-medium text-jw-texto-suave mb-3"
      >
        {label}
        {obligatorio && (
          <span className="text-jw-peligro" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>

      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={abierto}
          aria-controls={idLista}
          aria-autocomplete="list"
          aria-activedescendant={
            abierto && activo >= 0 ? `${idLista}-op-${activo}` : undefined
          }
          aria-invalid={!!error}
          aria-required={obligatorio || undefined}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          value={abierto ? consulta : etiquetaElegida}
          placeholder={
            abierto && etiquetaElegida
              ? etiquetaElegida
              : t(
                  "sc_placeholder",
                  "Escribí el nombre, número, país o provincia",
                )
          }
          onFocus={abrir}
          onClick={abrir}
          onChange={(e) => {
            setConsulta(e.target.value);
            setAbierto(true);
          }}
          onKeyDown={alTeclear}
          className={`${CLASE_ENTRADA} ${
            error
              ? "border-jw-peligro"
              : "border-jw-borde-control hover:border-jw-foco/70 focus:border-jw-foco"
          }`}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 end-0 flex w-9 items-center justify-center text-jw-campo-placeholder"
        >
          {buscando ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ChevronsUpDown className="w-4 h-4" />
          )}
        </span>

        {abierto && (
          <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-control border border-jw-borde-control bg-jw-card text-start text-jw-text-main shadow-flotante">
            <ul
              id={idLista}
              role="listbox"
              aria-label={label}
              className="max-h-64 overflow-y-auto py-1"
            >
              {lista.map((c, i) => {
                const marcada = c.id === value;
                const lugar = lugarDe(c);
                return (
                  <li
                    key={c.id}
                    id={`${idLista}-op-${i}`}
                    role="option"
                    aria-selected={marcada}
                    // mousedown no le saca el foco al campo; el clic elige.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => elegir(c)}
                    onMouseEnter={() => setActivo(i)}
                    className={`flex cursor-pointer items-start gap-2 px-3 py-2 ${
                      i === activo ? "bg-jw-hover" : ""
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-sm break-words ${marcada ? "font-semibold" : "font-medium"}`}
                      >
                        {c.nombre}
                        {c.numero_congregacion && (
                          <span dir="ltr" className="ms-1.5 text-jw-texto-suave">
                            ({c.numero_congregacion})
                          </span>
                        )}
                      </span>
                      {(lugar || !c.activa) && (
                        <span className="block text-xs text-jw-texto-suave break-words">
                          {lugar}
                          {!c.activa &&
                            `${lugar ? " · " : ""}${t("cong_estado_deshab", "Deshabilitada")}`}
                        </span>
                      )}
                    </span>
                    {marcada && (
                      <Check
                        className="mt-0.5 w-4 h-4 shrink-0 text-jw-foco"
                        aria-hidden="true"
                      />
                    )}
                  </li>
                );
              })}
            </ul>
            <p
              role="status"
              aria-live="polite"
              className={`border-t border-jw-borde-suave px-3 py-2 text-xs ${
                resultado.error ? "text-jw-peligro" : "text-jw-texto-suave"
              }`}
            >
              {mensajeEstado}
            </p>
          </div>
        )}
      </div>

      {error && (
        <p
          id={`${id}-msg`}
          aria-live="polite"
          className="flex items-start gap-1 text-xs text-jw-peligro mt-1"
        >
          <AlertCircle
            className="w-3.5 h-3.5 shrink-0 mt-px"
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">{error}</span>
        </p>
      )}
      {ayuda && (
        <p className="mt-1 text-xs text-jw-texto-suave break-words">{ayuda}</p>
      )}
    </div>
  );
}

export default SelectorCongregacion;