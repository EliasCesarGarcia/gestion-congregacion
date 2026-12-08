/**
 * ARCHIVO: PersonPicker.jsx
 * UBICACIÓN: frontend/src/components/ui/PersonPicker.jsx
 * DESCRIPCIÓN: Selector de persona CON BÚSQUEDA para los formularios (por
 * ejemplo, al otorgar el permiso de superadministrador). Se escribe y la lista
 * se filtra en el servidor mientras se escribe (pausa de 0,3 s), y también se
 * puede DESPLAZAR: la lista tiene altura fija con scroll y, al llegar al final,
 * pide las siguientes 20 personas sin perder lo ya cargado.
 *
 * Usa GET /api/personas/buscar (búsqueda sin distinguir mayúsculas ni tildes,
 * por apellido, nombre o situación). Solo se ofrecen personas de UNA
 * congregación (`congregacionId`) y, por defecto, en ALTA. Si cambia la
 * congregación, quien lo usa debe darle una `key` nueva (key={congregacionId})
 * para que no queden resultados de la anterior.
 *
 * Es un combobox accesible (patrón ARIA), igual que SelectorCongregacion:
 * flechas arriba y abajo para moverse (la flecha abajo en la última opción
 * carga más), Enter para elegir, Esc para cerrar, Tab para salir; los lectores
 * de pantalla anuncian la cantidad de resultados. Se ve igual que los demás
 * campos (fondo claro con tinte del tema, borde visible, foco del tema).
 *
 * Uso:
 *   <PersonPicker
 *     key={congregacionId}
 *     id="sa-add-persona"
 *     label={t("sa_buscar_persona", "Buscar persona")}
 *     congregacionId={congregacionId}
 *     value={persona}                 // la persona elegida (objeto) o null
 *     onChange={(p) => setPersona(p)} // al elegir una opción
 *     obligatorio
 *     error={errores.persona}
 *     ayuda="..."
 *   />
 *
 * Props: id, label, value (persona elegida o null), onChange(persona),
 * congregacionId, estado ("ALTA" por defecto), obligatorio, error, ayuda,
 * disabled.
 *
 * Reglas: texto al inicio, textos con t("clave", "Español"), colores jw-*,
 * tamaños en rem, propiedades lógicas (ps-, pe-, start/end), 0,75 rem entre la
 * etiqueta y la caja.
 */

import { useEffect, useId, useRef, useState } from "react";
import axios from "axios";
import { useTranslation } from "react-i18next";
import { AlertCircle, Check, Loader2, Search } from "lucide-react";

const LIMITE = 20;
const ESPERA_MS = 300;

// Mismas clases que los campos de Campo.jsx (con espacio para el ícono al final).
const CLASE_ENTRADA =
  "w-full min-h-10 bg-jw-campo-fondo text-jw-campo-texto placeholder:text-jw-campo-placeholder border rounded-control ps-3 pe-9 py-2 text-sm shadow-campo [color-scheme:light] outline-none transition-colors focus:ring-2 focus:ring-jw-foco/50 disabled:opacity-50";

const nombreDe = (p) => (p ? `${p.apellido} ${p.nombre}` : "");

function PersonPicker({
  id,
  label,
  value = null,
  onChange,
  congregacionId,
  estado = "ALTA",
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
  const [pagina, setPagina] = useState(1);
  const [cargandoMas, setCargandoMas] = useState(false);
  // `clave` dice a qué búsqueda pertenece la lista (si no coincide, está buscando).
  const [resultado, setResultado] = useState({
    clave: null,
    lista: [],
    total: 0,
    error: false,
  });
  const [activo, setActivo] = useState(-1);

  // --- Pausa al escribir: se pide 0,3 s después de la última tecla ---
  useEffect(() => {
    if (!abierto) return;
    const espera = setTimeout(
      () => {
        setConsultaFirme(consulta.trim());
        setPagina(1);
      },
      consulta === "" ? 0 : ESPERA_MS,
    );
    return () => clearTimeout(espera);
  }, [abierto, consulta]);

  // --- Búsqueda en el servidor (página 1 reemplaza; las siguientes se suman) ---
  useEffect(() => {
    if (!abierto || !congregacionId) return;
    const control = new AbortController();
    axios
      .get("/api/personas/buscar", {
        params: {
          congregacion_id: congregacionId,
          q: consultaFirme,
          estado,
          page: pagina,
          limit: LIMITE,
        },
        signal: control.signal,
      })
      .then(({ data }) => {
        const nuevas = Array.isArray(data.personas) ? data.personas : [];
        setResultado((previo) => {
          const base =
            pagina > 1 && previo.clave === consultaFirme ? previo.lista : [];
          const vistos = new Set(base.map((p) => p.id));
          return {
            clave: consultaFirme,
            lista: [...base, ...nuevas.filter((p) => !vistos.has(p.id))],
            total: Number(data.total) || nuevas.length,
            error: false,
          };
        });
        if (pagina === 1) setActivo(-1);
        setCargandoMas(false);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setResultado({
          clave: consultaFirme,
          lista: [],
          total: 0,
          error: true,
        });
        setCargandoMas(false);
      });
    return () => control.abort();
  }, [abierto, congregacionId, estado, consultaFirme, pagina]);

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
    abierto &&
    (consulta.trim() !== consultaFirme || resultado.clave !== consultaFirme);
  const hayMas = lista.length < total;
  const etiquetaElegida = value
    ? `${nombreDe(value)} (${t("per_id", "ID")} ${value.id})`
    : "";

  const abrir = () => {
    if (disabled || abierto) return;
    setConsulta("");
    setPagina(1);
    setAbierto(true);
  };

  const elegir = (p) => {
    setAbierto(false);
    setConsulta("");
    onChange?.(p);
  };

  // Pide las siguientes 20 personas (si las hay y no hay otro pedido en curso).
  const cargarMas = () => {
    if (cargandoMas || buscando || resultado.error || !hayMas) return;
    setCargandoMas(true);
    setPagina((p) => p + 1);
  };

  // Al llegar casi al final de la lista, se cargan más.
  const alDesplazar = (e) => {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 48) cargarMas();
  };

  const alTeclear = (e) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!abierto) {
          abrir();
        } else {
          if (activo >= lista.length - 1) cargarMas();
          setActivo((i) => Math.min(i + 1, lista.length - 1));
        }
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
      return t("pp_error", "No se pudo buscar a las personas.");
    }
    if (buscando) return t("sc_buscando", "Buscando…");
    if (cargandoMas) return t("pp_cargando_mas", "Cargando más…");
    if (lista.length === 0) {
      return t("sa_sin_personas", "No hay personas que coincidan.");
    }
    if (hayMas) {
      return t("pp_mostrando", {
        defaultValue:
          "Se muestran {{n}} de {{total}}. Desplácese para ver más o escriba para acotar.",
        n: lista.length,
        total,
      });
    }
    return t("pp_cantidad", {
      defaultValue: "{{n}} personas",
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
          maxLength={100}
          disabled={disabled}
          value={abierto ? consulta : etiquetaElegida}
          placeholder={
            abierto && etiquetaElegida
              ? etiquetaElegida
              : t("sa_ph_buscar", "Escriba el apellido o el nombre")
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
          {buscando || cargandoMas ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Search className="w-4 h-4" />
          )}
        </span>

        {abierto && (
          <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-control border border-jw-borde-control bg-jw-card text-start text-jw-text-main shadow-flotante">
            <ul
              id={idLista}
              role="listbox"
              aria-label={label}
              onScroll={alDesplazar}
              className="max-h-64 overflow-y-auto py-1"
            >
              {lista.map((p, i) => {
                const marcada = value?.id === p.id;
                return (
                  <li
                    key={p.id}
                    id={`${idLista}-op-${i}`}
                    role="option"
                    aria-selected={marcada}
                    // mousedown no le saca el foco al campo; el clic elige.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => elegir(p)}
                    onMouseEnter={() => setActivo(i)}
                    className={`flex cursor-pointer items-start gap-2 px-3 py-2 ${
                      i === activo ? "bg-jw-hover" : ""
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block break-words text-sm ${marcada ? "font-semibold" : "font-medium"}`}
                      >
                        {nombreDe(p)}
                      </span>
                      <span className="block text-xs text-jw-texto-suave tabular-nums">
                        {t("per_id", "ID")} {p.id}
                        {p.situacion_2 ? ` · ${p.situacion_2}` : ""}
                      </span>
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

export default PersonPicker;