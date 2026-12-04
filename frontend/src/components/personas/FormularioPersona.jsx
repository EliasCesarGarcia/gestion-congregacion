/**
 * ARCHIVO: FormularioPersona.jsx
 * UBICACIÓN: frontend/src/components/personas/FormularioPersona.jsx
 * DESCRIPCIÓN: Campos del formulario de una persona, compartidos por el alta
 * (modo "alta") y la edición (modo "edicion"). No guarda nada: la página que
 * lo usa maneja los valores, la validación y el pedido al backend.
 *
 * Cada caja lleva un placeholder (ejemplo genérico) y debajo una ayuda que
 * NO desaparece al escribir. El contacto se elige por país (el código +NN se
 * pone solo). Los valores del contacto son `contacto_pais` y
 * `contacto_numero`; la página arma "+NN número" al guardar.
 * `onSalir(nombre)` avisa a la página que se salió de un campo, para validarlo.
 *
 * Tamaño de las cajas (T4): en PC (desde `md`) el formulario va en dos columnas
 * de igual ancho y las cajas cortas van de a pares en el mismo renglón:
 * Apellido | Nombre, Fecha de alta | Condición, Situación 1 | Situación 2,
 * Ciudad | Partido, Provincia o estado | País. "Motivo de alta", "Grupo" y
 * "Código postal" quedan debajo con el mismo ancho que las de arriba (media
 * tarjeta). El contacto (país y número, de igual tamaño), la dirección y las
 * cajas de detalles ocupan todo el ancho. En celular y tableta angosta todo va
 * una caja debajo de la otra. Todas miden lo mismo de alto (ver Campo.jsx).
 * Para que una caja ocupe todo el ancho: envolverla en <div className={ANCHO_COMPLETO}>.
 *
 * Congregación (solo superadmin, en el alta): selector con búsqueda
 * (SelectorCongregacion), que filtra por nombre, número, país o provincia.
 *
 * Orden de las secciones (de lo más importante a lo menos):
 * datos personales, alta, situación y grupo, dirección y detalles.
 *
 * En modo "edicion" no se muestran congregación, motivo de alta ni grupo: el
 * grupo solo cambia con "mover", para que siempre quede en el historial.
 * La situación 3 (superintendente / auxiliar) tampoco está: se pone sola
 * desde el grupo. Las situaciones 1 y 2 se ven solo como lectura (se cambian
 * con fecha, paso 3.4).
 */

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import Tarjeta from "../ui/Tarjeta";
import TituloSeccion from "../ui/TituloSeccion";
import { CampoTexto, CampoSelect, CampoArea, CampoTelefono } from "../ui/Campo";
import SelectorCongregacion from "../SelectorCongregacion";
import { SITUACIONES_1, SITUACIONES_2 } from "../../config/personasConfig";
import { hoyISO } from "../../lib/fechas";
import {
  LIMITES,
  dividirContacto,
  listarPaises,
} from "../../lib/validaciones";

function Seccion({ titulo, children }) {
  return (
    <Tarjeta>
      <TituloSeccion>{titulo}</TituloSeccion>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>
    </Tarjeta>
  );
}

// Las cajas que ocupan las dos columnas (todo el ancho) en PC.
const ANCHO_COMPLETO = "md:col-span-2";

function FormularioPersona({
  modo = "alta",
  valores,
  errores = {},
  onCambiar,
  onSalir,
  // Solo superadmin en el alta:
  esSuper = false,
  congregacionId = "",
  onCongregacion,
  onCongregacionResuelta,
  // Solo en el alta:
  grupos = [],
  cargandoGrupos = false,
  errorGrupos = false,
  motivos = [],
  // Solo en la edición:
  fechaAltaObligatoria = true,
  actuales = {},
}) {
  const { t, i18n } = useTranslation();
  const esAlta = modo === "alta";

  // Países con su código, en el idioma de la pantalla.
  const idioma = (i18n.language || "es").split("-")[0];
  const paises = useMemo(() => listarPaises(idioma), [idioma]);

  // Props comunes de cada campo (id, valor, error, cambio y salida).
  const campo = (nombre) => ({
    id: `per-f-${nombre}`,
    value: valores[nombre],
    error: errores[nombre],
    onChange: (e) => onCambiar({ [nombre]: e.target.value }),
    onBlur: () => onSalir?.(nombre),
  });

  // Número de contacto: si se pega uno internacional ("+54 11 ..."), el país
  // se detecta solo y el número queda sin el código.
  const alNumero = (texto) => {
    if (texto.trimStart().startsWith("+")) {
      const { pais, numero } = dividirContacto(texto, valores.contacto_pais);
      onCambiar({ contacto_pais: pais, contacto_numero: numero });
    } else {
      onCambiar({ contacto_numero: texto });
    }
  };

  return (
    <div className="space-y-4">
      {esAlta && esSuper && (
        <Seccion titulo={t("per_s_congregacion", "Congregación")}>
          <div className={ANCHO_COMPLETO}>
            <SelectorCongregacion
              id="per-f-congregacion"
              label={t("per_congregacion", "Congregación")}
              obligatorio
              value={congregacionId}
              onChange={(id, congregacion) => onCongregacion(id, congregacion)}
              onResolver={onCongregacionResuelta}
              error={errores.congregacion}
              ayuda={t(
                "per_ayuda_congregacion",
                "La persona se carga en la congregación elegida.",
              )}
            />
          </div>
        </Seccion>
      )}

      <Seccion titulo={t("per_s_datos", "Datos personales")}>
        <CampoTexto
          {...campo("apellido")}
          label={t("per_f_apellido", "Apellido")}
          obligatorio
          autoComplete="off"
          maxLength={LIMITES.nombre}
          placeholder={t("per_ph_apellido", "Ej.: García López")}
          ayuda={t(
            "per_ayuda_apellido",
            "Solo letras, espacios, guion y apóstrofo. Ej.: García López.",
          )}
        />
        <CampoTexto
          {...campo("nombre")}
          label={t("per_f_nombre", "Nombre")}
          obligatorio
          autoComplete="off"
          maxLength={LIMITES.nombre}
          placeholder={t("per_ph_nombre", "Ej.: Juan Carlos")}
          ayuda={t(
            "per_ayuda_nombre",
            "Solo letras, espacios, guion y apóstrofo. Ej.: Juan Carlos.",
          )}
        />
        <div className={ANCHO_COMPLETO}>
          <CampoTelefono
            id="per-f-contacto_numero"
            label={t("per_contacto", "Contacto")}
            labelPais={t("per_contacto_pais", "País del teléfono")}
            pais={valores.contacto_pais}
            numero={valores.contacto_numero}
            paises={paises}
            error={errores.contacto_numero}
            // Se vuelve a mandar el número para que se limpie su error.
            onPais={(p) =>
              onCambiar({
                contacto_pais: p,
                contacto_numero: valores.contacto_numero,
              })
            }
            onNumero={alNumero}
            onBlur={() => onSalir?.("contacto_numero")}
            maxLength={30}
            placeholder={t("per_ph_contacto", "Ej.: 11 2345-6789")}
            ayuda={t(
              "per_ayuda_contacto",
              "Elija el país y escriba el número con código de área. Ej.: 11 2345-6789.",
            )}
          />
        </div>
      </Seccion>

      <Seccion titulo={t("per_s_alta", "Alta")}>
        <CampoTexto
          {...campo("fecha_alta")}
          type="date"
          max={hoyISO()}
          label={t("per_fecha_alta", "Fecha de alta")}
          obligatorio={esAlta || fechaAltaObligatoria}
          ayuda={
            esAlta
              ? t(
                  "per_ayuda_fecha_alta",
                  "Por defecto es hoy; puede ser una fecha pasada.",
                )
              : t(
                  "per_ayuda_fecha_alta_ed",
                  "Cambiarla ajusta el historial de altas y bajas.",
                )
          }
        />
        <CampoSelect
          {...campo("condicion")}
          label={t("per_f_condicion", "Condición")}
          ayuda={t(
            "per_ayuda_condicion",
            "Si no se conoce, puede quedar sin definir.",
          )}
        >
          <option value="">{t("per_sin_definir", "Sin definir")}</option>
          <option value="A">{t("per_activo", "Activo")}</option>
          <option value="I">{t("per_inactivo", "Inactivo")}</option>
        </CampoSelect>
        {esAlta && (
          <>
            <div>
              <CampoSelect
                {...campo("motivo_alta_id")}
                label={t("per_motivo_alta", "Motivo de alta")}
                obligatorio
                ayuda={t("per_baja_ayuda_motivo", "Obligatorio.")}
              >
                <option value="">{t("per_elegir", "Elegir…")}</option>
                {motivos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </CampoSelect>
            </div>
            <div className={ANCHO_COMPLETO}>
              <CampoArea
                {...campo("detalles_alta")}
                rows={3}
                maxLength={600}
                label={t("per_detalles_alta", "Detalles del alta")}
                placeholder={t(
                  "per_ph_detalles_alta",
                  "Ej.: Se mudó a la zona",
                )}
                ayuda={t(
                  "per_baja_ayuda_detalles",
                  "Opcional, hasta 100 palabras. Queda en el historial de la persona.",
                )}
              />
            </div>
          </>
        )}
      </Seccion>

      {esAlta && (
        <Seccion titulo={t("per_s_situacion", "Situación y grupo")}>
          <CampoSelect
            {...campo("situacion_1")}
            label={t("per_f_sit1", "Situación 1")}
          >
            {SITUACIONES_1.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </CampoSelect>
          <CampoSelect
            {...campo("situacion_2")}
            label={t("per_f_sit2", "Situación 2")}
          >
            <option value="">{t("per_sin_situacion", "Sin situación")}</option>
            {SITUACIONES_2.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </CampoSelect>
          <div>
            <CampoSelect
              {...campo("grupo_id")}
              label={t("per_f_grupo", "Grupo")}
              disabled={cargandoGrupos}
              error={
                errorGrupos
                  ? t("per_error_grupos", "No se pudo cargar la lista de grupos.")
                  : undefined
              }
              ayuda={
                !cargandoGrupos && !errorGrupos && grupos.length === 0
                  ? t(
                      "per_sin_grupos_cong",
                      "Esta congregación todavía no tiene grupos.",
                    )
                  : t(
                      "per_ayuda_grupo",
                      "Opcional. Solo se ofrecen los grupos vigentes.",
                    )
              }
            >
              <option value="">
                {cargandoGrupos
                  ? t("per_cargando", "Cargando…")
                  : t("per_sin_grupo", "Sin grupo")}
              </option>
              {grupos.map((g) => (
                <option key={g.id} value={g.id}>
                  {t("per_grupo", "Grupo")} {g.numero}
                </option>
              ))}
            </CampoSelect>
          </div>
        </Seccion>
      )}

      {!esAlta && (
        <Seccion titulo={t("per_s_situacion_actual", "Situación y grupo")}>
          <div className={ANCHO_COMPLETO}>
            <p className="text-sm text-jw-text-main">
              {[actuales.situacion_1, actuales.situacion_2, actuales.situacion_3]
                .filter(Boolean)
                .join(" · ") || t("per_sin_situacion", "Sin situación")}
            </p>
            <p className="text-sm text-jw-text-main mt-1">
              {actuales.grupo != null
                ? `${t("per_grupo", "Grupo")} ${actuales.grupo}`
                : t("per_sin_grupo", "Sin grupo")}
            </p>
            <p className="text-xs text-jw-texto-suave mt-2">
              {t(
                "per_ayuda_sit_lectura",
                "La situación y el grupo no se editan acá: cambian con fecha y quedan en el historial.",
              )}
            </p>
          </div>
        </Seccion>
      )}

      <Seccion titulo={t("per_s_direccion", "Dirección (opcional)")}>
        <div className={ANCHO_COMPLETO}>
          <CampoTexto
            {...campo("direccion")}
            label={t("per_direccion", "Dirección")}
            autoComplete="off"
            maxLength={LIMITES.direccion}
            contador
            placeholder={t("per_ph_direccion", "Ej.: Av. Libertador 1234, piso 3")}
            ayuda={t(
              "per_ayuda_direccion",
              "Calle, número y, si corresponde, piso o departamento.",
            )}
          />
        </div>
        <CampoTexto
          {...campo("ciudad")}
          label={t("per_ciudad", "Ciudad")}
          autoComplete="off"
          maxLength={LIMITES.ubicacion}
          placeholder={t("per_ph_ciudad", "Ej.: Córdoba")}
          ayuda={t("per_ayuda_ciudad", "Ciudad o localidad.")}
        />
        <CampoTexto
          {...campo("partido")}
          label={t("per_partido", "Partido")}
          autoComplete="off"
          maxLength={LIMITES.ubicacion}
          placeholder={t("per_ph_partido", "Ej.: San Martín")}
          ayuda={t("per_ayuda_partido", "Partido o departamento.")}
        />
        <CampoTexto
          {...campo("provincia_estado")}
          label={t("per_provincia", "Provincia o estado")}
          autoComplete="off"
          maxLength={LIMITES.ubicacion}
          placeholder={t("per_ph_provincia", "Ej.: Santa Fe")}
          ayuda={t("per_ayuda_provincia", "Provincia, estado o región.")}
        />
        <CampoTexto
          {...campo("pais")}
          label={t("per_pais", "País")}
          autoComplete="off"
          maxLength={LIMITES.ubicacion}
          placeholder={t("per_ph_pais", "Ej.: Argentina")}
          ayuda={t("per_ayuda_pais", "País de residencia.")}
        />
        <CampoTexto
          {...campo("codigo_postal")}
          label={t("per_codigo_postal", "Código postal")}
          autoComplete="off"
          maxLength={LIMITES.postal}
          placeholder={t("per_ph_cp", "Ej.: B1618")}
          ayuda={t(
            "per_ayuda_cp",
            "Letras y números, sin símbolos. Ej.: B1618.",
          )}
        />
      </Seccion>

      <Seccion titulo={t("per_s_detalles", "Detalles")}>
        <div className={ANCHO_COMPLETO}>
          <CampoArea
            {...campo("detalles")}
            rows={4}
            maxLength={LIMITES.detalles}
            label={t("per_detalles", "Detalles")}
            placeholder={t(
              "per_ph_detalles",
              "Notas sobre la persona (opcional)",
            )}
            ayuda={t(
              "per_ayuda_detalles",
              "Datos útiles sobre la persona. Es opcional.",
            )}
          />
        </div>
      </Seccion>
    </div>
  );
}

export default FormularioPersona;
