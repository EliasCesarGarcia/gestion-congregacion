/**
 * ARCHIVO: DialogoMotivo.jsx
 * UBICACIÓN: frontend/src/components/motivos/DialogoMotivo.jsx
 * DESCRIPCIÓN: Ventana de confirmación del catálogo de motivos. Atiende las
 * cinco acciones: "activo" (activar o desactivar un uso), "orden", "renombrar",
 * "agregar-uso" y "nuevo". Valida en pantalla, manda el cambio al backend (que
 * vuelve a validar) y muestra su error dentro de la ventana, sin cerrarla.
 *
 * La página la dibuja SOLO mientras hay una acción en curso. Por eso cada vez
 * que se abre arranca con sus campos limpios (no hace falta reiniciarlos).
 *
 * Props:
 *  - dialogo: { tipo, motivo, uso } (motivo y uso pueden ser null según el tipo)
 *  - motivos: el catálogo completo (para calcular el orden de un uso nuevo)
 *  - onCerrar(): cerrar sin guardar
 *  - onGuardado(mensaje): se guardó bien; la página cierra la ventana, muestra
 *    el mensaje y vuelve a pedir el catálogo
 *
 * Backend (solo superadmin):
 *  - POST /api/admin/catalogo-motivos/crear  -> { nombre, usos: [{ uso, orden }] }
 *  - POST /api/admin/catalogo-motivos/editar -> { id, nombre }
 *  - POST /api/admin/catalogo-motivos/uso    -> { motivo_id, uso, orden?, activo? }
 */

import { useState } from "react";
import { useTranslation } from "react-i18next";
import axios from "axios";
import Confirmacion from "../ui/Confirmacion";
import LineaRotulada from "../ui/LineaRotulada";
import { CampoSelect, CampoTexto } from "../ui/Campo";
import { textoError } from "../../lib/gruposApi";
import {
  MAX_ORDEN,
  MAX_TEXTO,
  USOS,
  nombreDeUso,
  ordenSiguiente,
  usosFaltantes,
} from "./usos";

function DialogoMotivo({ dialogo, motivos, onCerrar, onGuardado }) {
  const { t } = useTranslation();
  const { tipo, motivo, uso } = dialogo;

  const [texto, setTexto] = useState(
    tipo === "renombrar" && motivo ? motivo.nombre : "",
  );
  const [orden, setOrden] = useState(
    tipo === "orden" && uso ? String(uso.orden) : "",
  );
  const [usoElegido, setUsoElegido] = useState(
    tipo === "agregar-uso" && motivo ? usosFaltantes(motivo)[0]?.id || "" : "",
  );
  const [usosNuevo, setUsosNuevo] = useState([]);
  const [errorCampo, setErrorCampo] = useState("");
  const [errorDlg, setErrorDlg] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cerrar = () => {
    if (!enviando) onCerrar();
  };

  const alternarUsoNuevo = (id) => {
    setErrorDlg("");
    setUsosNuevo((lista) =>
      lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id],
    );
  };

  // --- Guardar: valida en pantalla y manda al backend ---
  const aceptar = async () => {
    setErrorCampo("");
    setErrorDlg("");

    let url = "";
    let cuerpo = {};
    let ok = "";

    if (tipo === "renombrar" || tipo === "nuevo") {
      const nombre = texto.trim();
      if (!nombre) {
        setErrorCampo(t("mc_err_nombre", "Escriba el nombre del motivo."));
        return;
      }
      if (tipo === "renombrar") {
        url = "/api/admin/catalogo-motivos/editar";
        cuerpo = { id: motivo.id, nombre };
        ok = t("mc_ok_renombrar", "Motivo renombrado.");
      } else {
        if (usosNuevo.length === 0) {
          setErrorDlg(
            t("mc_err_usos", "Elija al menos una lista donde se ofrecerá."),
          );
          return;
        }
        url = "/api/admin/catalogo-motivos/crear";
        cuerpo = {
          nombre,
          usos: usosNuevo.map((id) => ({
            uso: id,
            orden: ordenSiguiente(id, motivos),
          })),
        };
        ok = t("mc_ok_crear", "Motivo guardado.");
      }
    } else if (tipo === "orden") {
      const numero = Number.parseInt(orden, 10);
      if (!/^\d+$/.test(orden.trim()) || numero < 0 || numero > MAX_ORDEN) {
        setErrorCampo(
          t("mc_err_orden", "El orden es un número entero de 0 a 9999."),
        );
        return;
      }
      url = "/api/admin/catalogo-motivos/uso";
      cuerpo = { motivo_id: motivo.id, uso: uso.uso, orden: numero };
      ok = t("mc_ok_orden", "Orden guardado.");
    } else if (tipo === "agregar-uso") {
      if (!usoElegido) {
        setErrorCampo(t("mc_err_uso", "Elija la lista donde se ofrecerá."));
        return;
      }
      url = "/api/admin/catalogo-motivos/uso";
      cuerpo = {
        motivo_id: motivo.id,
        uso: usoElegido,
        orden: ordenSiguiente(usoElegido, motivos),
      };
      ok = t("mc_ok_agregar_uso", "Uso agregado.");
    } else if (tipo === "activo") {
      url = "/api/admin/catalogo-motivos/uso";
      cuerpo = { motivo_id: motivo.id, uso: uso.uso, activo: !uso.activo };
      ok = uso.activo
        ? t("mc_ok_desactivado", "Uso desactivado.")
        : t("mc_ok_activado", "Uso activado.");
    } else {
      return;
    }

    setEnviando(true);
    try {
      await axios.post(url, cuerpo);
      // La página cierra la ventana (este componente se desmonta).
      onGuardado(ok);
    } catch (err) {
      setErrorDlg(
        textoError(
          err,
          t("mc_err_general", "No se pudo guardar. Intente de nuevo."),
        ),
      );
      setEnviando(false);
    }
  };

  // --- Contenido de la ventana según el tipo ---
  const lineasMotivo = (m, u) => (
    <div className="space-y-1 text-sm text-jw-text-main">
      <p className="break-words">
        <LineaRotulada rotulo={t("mc_rotulo_motivo", "Motivo")}>
          {m.nombre}
        </LineaRotulada>
      </p>
      {u && (
        <p className="break-words">
          <LineaRotulada rotulo={t("mc_rotulo_uso", "Uso")}>
            {nombreDeUso(u.uso, t)}
          </LineaRotulada>
        </p>
      )}
    </div>
  );

  const ayudaNombre = t(
    "mc_ayuda_nombre",
    "Obligatorio, hasta 100 caracteres y sin repetir otro motivo.",
  );
  const placeholderNombre = t("mc_ph_nombre", "Ej.: Mudanza");

  let titulo = "";
  let mensaje = "";
  let textoAceptar = "";
  let cuerpoDialogo = null;

  if (tipo === "activo") {
    titulo = uso.activo
      ? t("mc_dlg_desactivar", "¿Desactivar este uso?")
      : t("mc_dlg_activar", "¿Activar este uso?");
    mensaje = uso.activo
      ? t(
          "mc_dlg_desactivar_msg",
          "El motivo deja de ofrecerse en esa lista. El historial conserva el texto con que se usó.",
        )
      : t("mc_dlg_activar_msg", "El motivo vuelve a ofrecerse en esa lista.");
    textoAceptar = uso.activo
      ? t("mc_desactivar", "Desactivar")
      : t("mc_activar", "Activar");
    cuerpoDialogo = lineasMotivo(motivo, uso);
  } else if (tipo === "orden") {
    titulo = t("mc_dlg_orden", "Cambiar el orden");
    mensaje = t(
      "mc_dlg_orden_msg",
      "En la lista aparece primero el número más chico.",
    );
    textoAceptar = t("mc_guardar", "Guardar");
    cuerpoDialogo = (
      <div className="space-y-4">
        {lineasMotivo(motivo, uso)}
        <CampoTexto
          id="mc-orden"
          label={t("mc_orden", "Orden")}
          obligatorio
          type="number"
          min={0}
          max={MAX_ORDEN}
          placeholder="1"
          value={orden}
          disabled={enviando}
          error={errorCampo}
          ayuda={t("mc_ayuda_orden", "Número entero de 0 a 9999.")}
          onChange={(e) => {
            setErrorCampo("");
            setOrden(e.target.value);
          }}
        />
      </div>
    );
  } else if (tipo === "renombrar") {
    titulo = t("mc_dlg_renombrar", "Renombrar el motivo");
    mensaje = t(
      "mc_dlg_renombrar_msg",
      "El cambio no modifica el historial anterior: cada registro guarda su propia copia del texto.",
    );
    textoAceptar = t("mc_guardar", "Guardar");
    cuerpoDialogo = (
      <div className="space-y-4">
        <p className="text-sm text-jw-text-main break-words">
          <LineaRotulada rotulo={t("mc_rotulo_actual", "Nombre actual")}>
            {motivo.nombre}
          </LineaRotulada>
        </p>
        <CampoTexto
          id="mc-nombre"
          label={t("mc_nombre_nuevo", "Nombre nuevo")}
          obligatorio
          maxLength={MAX_TEXTO}
          autoComplete="off"
          placeholder={placeholderNombre}
          value={texto}
          disabled={enviando}
          error={errorCampo}
          ayuda={ayudaNombre}
          onChange={(e) => {
            setErrorCampo("");
            setTexto(e.target.value);
          }}
        />
      </div>
    );
  } else if (tipo === "agregar-uso") {
    titulo = t("mc_dlg_agregar_uso", "Agregar un uso");
    mensaje = t(
      "mc_dlg_agregar_uso_msg",
      "El motivo se ofrecerá, activo, en la lista que elija.",
    );
    textoAceptar = t("mc_guardar", "Guardar");
    cuerpoDialogo = (
      <div className="space-y-4">
        {lineasMotivo(motivo, null)}
        <CampoSelect
          id="mc-uso"
          label={t("mc_rotulo_uso", "Uso")}
          obligatorio
          value={usoElegido}
          disabled={enviando}
          error={errorCampo}
          onChange={(e) => {
            setErrorCampo("");
            setUsoElegido(e.target.value);
          }}
        >
          {usosFaltantes(motivo).map((u) => (
            <option key={u.id} value={u.id}>
              {t(u.clave, u.texto)}
            </option>
          ))}
        </CampoSelect>
      </div>
    );
  } else if (tipo === "nuevo") {
    titulo = t("mc_dlg_nuevo", "Nuevo motivo");
    mensaje = t(
      "mc_dlg_nuevo_msg",
      "Si el nombre ya existe, se le suman las listas elegidas.",
    );
    textoAceptar = t("mc_guardar", "Guardar");
    cuerpoDialogo = (
      <div className="space-y-4">
        <CampoTexto
          id="mc-nombre"
          label={t("mc_nombre", "Nombre")}
          obligatorio
          maxLength={MAX_TEXTO}
          autoComplete="off"
          placeholder={placeholderNombre}
          value={texto}
          disabled={enviando}
          error={errorCampo}
          ayuda={ayudaNombre}
          onChange={(e) => {
            setErrorCampo("");
            setTexto(e.target.value);
          }}
        />
        <fieldset className="space-y-1">
          <legend className="text-xs font-medium text-jw-texto-suave mb-1">
            {t("mc_se_ofrece_en", "Se ofrece en")}
            <span className="text-jw-peligro" aria-hidden="true">
              {" "}
              *
            </span>
          </legend>
          {USOS.map((u) => (
            <label
              key={u.id}
              className="flex items-center gap-2 min-h-8 text-sm text-jw-text-main cursor-pointer"
            >
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-jw-foco"
                checked={usosNuevo.includes(u.id)}
                disabled={enviando}
                onChange={() => alternarUsoNuevo(u.id)}
              />
              {t(u.clave, u.texto)}
            </label>
          ))}
        </fieldset>
      </div>
    );
  }

  return (
    <Confirmacion
      abierto
      titulo={titulo}
      mensaje={mensaje}
      textoAceptar={textoAceptar}
      ancho="max-w-lg"
      cargando={enviando}
      error={errorDlg}
      onAceptar={aceptar}
      onCancelar={cerrar}
    >
      {cuerpoDialogo}
    </Confirmacion>
  );
}

export default DialogoMotivo;
