/**
 * ARCHIVO: Campo.jsx
 * UBICACIÓN: frontend/src/components/ui/Campo.jsx
 * DESCRIPCIÓN: Campos de formulario compartidos (texto, desplegable y área de
 * texto) con etiqueta, marca de obligatorio, ayuda, error y contador.
 *
 * Reglas de los formularios:
 * - Cada campo lleva placeholder (un ejemplo genérico) y, debajo, una ayuda
 *   que NO desaparece al escribir: dice la regla del campo.
 * - Si el campo está mal, el error se ve en rojo ENCIMA de la ayuda (la regla
 *   sigue a la vista) y sin borrar lo ya escrito.
 * - P4: etiquetas y ayudas usan text-jw-texto-suave (sin opacity-*), campos con
 *   fondo propio (jw-fondo-campo) y anillo de foco del tema.
 * - T1: los campos llevan fondo casi blanco con el tinte del tema
 *   (jw-campo-fondo) y texto oscuro (jw-campo-texto) en TODOS los temas y
 *   horarios, borde visible (jw-borde-control, 3:1 contra la tarjeta), sombra
 *   interior fina y color-scheme claro (la lista desplegable del navegador no
 *   sale oscura). CampoClave suma el ojo para mostrar u ocultar la contraseña.
 * - ESPACIADO: 0,75 rem (12 px) entre la etiqueta y la caja. Los 1,5 rem
 *   (24 px) entre un campo y el encabezado o bloque siguiente y los 2 rem
 *   (32 px) entre el último campo y los botones los pone el formulario que usa
 *   los campos (gap-6 entre campos y pt-2 antes de los botones; ver
 *   AddSuperAdminPanel como modelo).
 * - Etiqueta flotante (estilo Material / iOS): con la prop `flotante`, CampoTexto
 *   y CampoClave ponen la etiqueta DENTRO del campo; al enfocar o escribir sube
 *   y se achica, y el ejemplo (placeholder) aparece al enfocar. Por defecto está
 *   apagada (etiqueta arriba, como siempre) para no cambiar de golpe los
 *   formularios que faltan migrar; hoy solo la usa el login. Se ignora en
 *   CampoSelect, CampoArea y CampoTelefono.
 * - Altura: todas las cajas (texto, fecha, desplegable) miden al menos 2,5 rem
 *   (min-h-10), así quedan del mismo alto en cualquier navegador.
 * - Los errores usan --color-jw-peligro (rojo ajustado al tema para que se lea).
 * - `contador`: muestra "largo/máximo" a la derecha (necesita `maxLength`).
 *   En el área de texto está activado por defecto.
 */

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, Eye, EyeOff } from "lucide-react";

const CLASE_ENTRADA =
  "w-full min-h-10 bg-jw-campo-fondo text-jw-campo-texto placeholder:text-jw-campo-placeholder border rounded-control px-3 py-2 text-sm shadow-campo [color-scheme:light] outline-none transition-colors focus:ring-2 focus:ring-jw-foco/50 disabled:opacity-50";

// Variante con etiqueta flotante: más alto arriba para la etiqueta chica, y el
// ejemplo (placeholder) solo se ve al enfocar.
const CLASE_ENTRADA_FLOTANTE = CLASE_ENTRADA.replace(
  " py-2 ",
  " pt-5 pb-1.5 ",
).replace(
  "placeholder:text-jw-campo-placeholder",
  "placeholder:text-transparent focus:placeholder:text-jw-campo-placeholder",
);

// Etiqueta que vive dentro del campo (el campo lleva la clase "peer").
// Chica y arriba si el campo tiene foco o contenido; grande y al medio si no.
function EtiquetaFlotante({ id, label, obligatorio }) {
  return (
    <label
      htmlFor={id}
      className="pointer-events-none absolute start-3 top-3 max-w-[calc(100%-1.5rem)] truncate text-sm text-jw-campo-placeholder transition-all duration-150 ease-apple peer-focus:top-1.5 peer-focus:text-[0.6875rem] peer-[:not(:placeholder-shown)]:top-1.5 peer-[:not(:placeholder-shown)]:text-[0.6875rem]"
    >
      {label}
      {obligatorio && (
        <span aria-hidden="true">{" *"}</span>
      )}
    </label>
  );
}

function Envoltorio({
  id,
  label,
  obligatorio,
  error,
  ayuda,
  contador,
  largo,
  maximo,
  flotante = false,
  children,
}) {
  const mostrarContador = contador && maximo > 0;
  return (
    <div>
      {!flotante && (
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
      )}
      {children}
      {error && (
        <p
          id={`${id}-msg`}
          aria-live="polite"
          className="flex items-start gap-1 text-xs text-jw-peligro mt-1"
        >
          <AlertCircle
            size={14}
            aria-hidden="true"
            className="shrink-0 mt-px"
          />
          <span className="min-w-0 break-words">{error}</span>
        </p>
      )}
      {(ayuda || mostrarContador) && (
        <div className="flex items-start justify-between gap-2 mt-1">
          {ayuda ? (
            <p
              id={`${id}-ayuda`}
              className="text-xs text-jw-texto-suave min-w-0 break-words"
            >
              {ayuda}
            </p>
          ) : (
            <span />
          )}
          {mostrarContador && (
            <span
              className={`text-xs shrink-0 tabular-nums ${
                largo >= maximo
                  ? "text-jw-peligro"
                  : "text-jw-texto-suave"
              }`}
              aria-hidden="true"
            >
              {largo}/{maximo}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

const claseBorde = (error) =>
  error
    ? "border-jw-peligro"
    : "border-jw-borde-control hover:border-jw-foco/70 focus:border-jw-foco";

// Ids de los textos que describen al campo (error y ayuda, si existen).
const describedBy = (id, error, ayuda) => {
  const ids = [error && `${id}-msg`, ayuda && `${id}-ayuda`].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
};

export function CampoTexto({
  id,
  label,
  obligatorio,
  error,
  ayuda,
  contador = false,
  flotante = false,
  ...resto
}) {
  const entrada = (
    <input
      id={id}
      required={obligatorio}
      aria-invalid={!!error}
      aria-describedby={describedBy(id, error, ayuda)}
      className={`${flotante ? `${CLASE_ENTRADA_FLOTANTE} peer` : CLASE_ENTRADA} ${claseBorde(error)}`}
      {...resto}
      placeholder={resto.placeholder || (flotante ? " " : undefined)}
    />
  );
  return (
    <Envoltorio
      {...{ id, label, obligatorio, error, ayuda, contador, flotante }}
      largo={String(resto.value ?? "").length}
      maximo={resto.maxLength}
    >
      {flotante ? (
        <div className="relative">
          {entrada}
          <EtiquetaFlotante {...{ id, label, obligatorio }} />
        </div>
      ) : (
        entrada
      )}
    </Envoltorio>
  );
}

export function CampoSelect({
  id,
  label,
  obligatorio,
  error,
  ayuda,
  children,
  ...resto
}) {
  return (
    <Envoltorio {...{ id, label, obligatorio, error, ayuda }}>
      <select
        id={id}
        required={obligatorio}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error, ayuda)}
        className={`${CLASE_ENTRADA} ${claseBorde(error)}`}
        {...resto}
      >
        {children}
      </select>
    </Envoltorio>
  );
}

export function CampoArea({
  id,
  label,
  obligatorio,
  error,
  ayuda,
  contador = true,
  ...resto
}) {
  return (
    <Envoltorio
      {...{ id, label, obligatorio, error, ayuda, contador }}
      largo={String(resto.value ?? "").length}
      maximo={resto.maxLength}
    >
      <textarea
        id={id}
        required={obligatorio}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error, ayuda)}
        className={`${CLASE_ENTRADA} ${claseBorde(error)} resize-y`}
        {...resto}
      />
    </Envoltorio>
  );
}

/**
 * CampoTelefono: país (con su código +NN) y número, en una sola fila y con
 * el MISMO tamaño (dos mitades iguales).
 * La página guarda `pais` y `numero` por separado y arma "+NN número" al
 * guardar (ver lib/validaciones.js). Solo deja escribir números, espacios,
 * guiones y paréntesis; un "+" inicial lo resuelve la página (pegado de un
 * número internacional).
 */
export function CampoTelefono({
  id,
  label,
  labelPais,
  obligatorio,
  error,
  ayuda,
  pais,
  numero,
  paises = [],
  onPais,
  onNumero,
  ...resto
}) {
  return (
    <Envoltorio {...{ id, label, obligatorio, error, ayuda }}>
      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0">
          <select
            aria-label={labelPais}
            value={pais}
            onChange={(e) => onPais(e.target.value)}
            className={`${CLASE_ENTRADA} ${claseBorde(error)}`}
          >
            {paises.map((p) => (
              <option key={p.codigo} value={p.codigo}>
                {p.nombre} +{p.llamada}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <input
            id={id}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            aria-invalid={!!error}
            aria-describedby={describedBy(id, error, ayuda)}
            value={numero}
            onChange={(e) =>
              onNumero(e.target.value.replace(/[^0-9 ()+-]/g, ""))
            }
            className={`${CLASE_ENTRADA} ${claseBorde(error)}`}
            {...resto}
          />
        </div>
      </div>
    </Envoltorio>
  );
}

/**
 * CampoClave: campo de contraseña con un botón de ojo para mostrarla u
 * ocultarla. Mismas reglas de etiqueta, ayuda y error que los demás campos.
 * Para el login: autoComplete="current-password" (o "new-password").
 */
export function CampoClave({
  id,
  label,
  obligatorio,
  error,
  ayuda,
  flotante = false,
  ...resto
}) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <Envoltorio {...{ id, label, obligatorio, error, ayuda, flotante }}>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          required={obligatorio}
          aria-invalid={!!error}
          aria-describedby={describedBy(id, error, ayuda)}
          className={`${flotante ? `${CLASE_ENTRADA_FLOTANTE} peer` : CLASE_ENTRADA} ${claseBorde(error)} pe-11`}
          {...resto}
          placeholder={resto.placeholder || (flotante ? " " : undefined)}
        />
        {flotante && <EtiquetaFlotante {...{ id, label, obligatorio }} />}
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-label={
            visible
              ? t("ui_ocultar_clave", "Ocultar contraseña")
              : t("ui_mostrar_clave", "Mostrar contraseña")
          }
          className="absolute inset-y-0 end-0 flex w-11 items-center justify-center rounded-control text-jw-campo-placeholder transition-colors hover:text-jw-campo-texto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-jw-foco"
        >
          {visible ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </Envoltorio>
  );
}