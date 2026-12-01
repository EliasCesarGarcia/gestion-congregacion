/**
 * ARCHIVO: VisorImagen.jsx
 * UBICACIÓN: frontend/src/components/configuracion/VisorImagen.jsx   (carpeta nueva)
 * DESCRIPCIÓN: Ventana "Ver imagen" de Configuración: muestra la foto de fondo
 * del tema SOLA y completa (object-contain), sin recortes. PC y Laptop usan la
 * foto horizontal; Tablet y Celular, la vertical.
 *
 * - Ocupa casi toda la pantalla (92 % de ancho y 90 % de alto), no toda.
 * - Dentro se puede elegir Mañana / Tarde / Noche y pasar de un dispositivo al
 *   siguiente con las flechas (o con las teclas izquierda y derecha).
 * - Arriba, una línea fina con el tema, el dispositivo y la resolución real de
 *   la foto (se lee al cargarla).
 * - Se cierra con clic afuera, Esc o la X. El foco vuelve al botón que la abrió.
 * - Se dibuja en un portal, con el foco atrapado dentro (como Confirmacion).
 * - Solo usa variables de tema (jw-*), tamaños en rem y propiedades lógicas
 *   (en idiomas de derecha a izquierda las flechas se invierten solas).
 *
 * Se monta SOLO cuando está abierta: `{abierto && <VisorImagen ... />}`. Lo que
 * recibe como "inicial" se lee una vez, al abrir.
 *
 * Props:
 *   temaId, nombreTema        tema activo
 *   dispositivos              lista [{ id, formato: "pc" | "movil" }]
 *   nombresDispositivo        { id: "Texto traducido" }
 *   nombresHorario            textos de Mañana, Tarde y Noche (en el orden de HORARIOS)
 *   dispositivoInicial        id del dispositivo con el que abre
 *   horarioInicial            posición (0, 1 o 2) del horario con el que abre
 *   onCerrar                  función que cierra la ventana
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { HORARIOS, imagenesDe } from "../../config/themeConfig";

const ENFOCABLES =
  "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])";

const CLASE_REDONDO =
  "absolute top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-jw-borde-control bg-jw-card text-jw-text-main shadow-flotante transition hover:bg-jw-hover active:scale-95";

function VisorImagen({
  temaId,
  nombreTema,
  dispositivos,
  nombresDispositivo,
  nombresHorario,
  dispositivoInicial,
  horarioInicial,
  onCerrar,
}) {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.dir
    ? i18n.dir() === "rtl"
    : ["ar", "he"].includes(i18n.language);

  const cuadro = useRef(null);
  const botonCerrar = useRef(null);

  const [posDispositivo, setPosDispositivo] = useState(() =>
    Math.max(
      0,
      dispositivos.findIndex((d) => d.id === dispositivoInicial),
    ),
  );
  const [posHorario, setPosHorario] = useState(horarioInicial);
  // Medidas reales de la foto que se está viendo (se leen al cargar)
  const [medidas, setMedidas] = useState({ src: "", ancho: 0, alto: 0 });

  const dispositivo = dispositivos[posDispositivo];
  const src =
    imagenesDe(temaId, HORARIOS[posHorario])?.[dispositivo.formato] ?? null;

  const siguiente = () =>
    setPosDispositivo((p) => (p + 1) % dispositivos.length);
  const anterior = () =>
    setPosDispositivo((p) => (p - 1 + dispositivos.length) % dispositivos.length);

  // Las funciones de cierre y cambio van en referencias para que el efecto del
  // teclado no se reinicie en cada dibujo.
  const accionesRef = useRef({});
  useEffect(() => {
    accionesRef.current = { onCerrar, siguiente, anterior, isRtl };
  });

  // Bloquea el desplazamiento de fondo, lleva el foco adentro y lo devuelve al cerrar.
  useEffect(() => {
    const previo = document.activeElement;
    const desborde = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    botonCerrar.current?.focus();
    return () => {
      document.body.style.overflow = desborde;
      if (previo instanceof HTMLElement) previo.focus();
    };
  }, []);

  // Esc cierra; flechas cambian de dispositivo; Tab se queda dentro de la ventana.
  useEffect(() => {
    const alTeclear = (e) => {
      const { onCerrar: cerrar, siguiente: sig, anterior: ant, isRtl: rtl } =
        accionesRef.current;
      if (e.key === "Escape") {
        e.preventDefault();
        cerrar?.();
        return;
      }
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        // Con el foco en el selector de horario las flechas son de ese control
        if (e.target instanceof HTMLElement && e.target.closest("[role=radiogroup]"))
          return;
        e.preventDefault();
        const haciaAdelante = (e.key === "ArrowRight") !== rtl;
        if (haciaAdelante) sig();
        else ant();
        return;
      }
      if (e.key !== "Tab" || !cuadro.current) return;
      const lista = cuadro.current.querySelectorAll(ENFOCABLES);
      if (lista.length === 0) return;
      const primero = lista[0];
      const ultimo = lista[lista.length - 1];
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, []);

  const resolucion =
    src && medidas.src === src
      ? `${medidas.ancho} × ${medidas.alto} px`
      : "…";

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-jw-velo backdrop-blur-sm"
        aria-hidden="true"
        onClick={onCerrar}
      />

      <div
        ref={cuadro}
        role="dialog"
        aria-modal="true"
        aria-labelledby="visor-titulo"
        className="relative flex h-[90dvh] w-[92vw] flex-col gap-3 overflow-hidden rounded-hoja border border-jw-borde-suave bg-jw-card p-4 text-start text-jw-text-main shadow-hoja"
      >
        {/* Línea fina: tema, dispositivo y resolución, y la X para cerrar */}
        <div className="flex items-center gap-3">
          <p
            id="visor-titulo"
            className="min-w-0 flex-1 truncate text-xs text-jw-texto-suave"
          >
            <strong className="font-semibold text-jw-text-main">
              {nombreTema}
            </strong>{" "}
            · {nombresDispositivo[dispositivo.id]} · {resolucion}
          </p>
          <button
            ref={botonCerrar}
            type="button"
            onClick={onCerrar}
            aria-label={t("visor_cerrar", "Cerrar")}
            className="flex size-10 shrink-0 items-center justify-center rounded-control border border-jw-borde-control bg-jw-card text-jw-text-main transition hover:bg-jw-hover active:scale-95"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {/* La imagen sola, completa */}
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-control border border-jw-borde-suave bg-jw-body">
          {src ? (
            <img
              key={src}
              src={src}
              alt={t("visor_alt", "Foto de fondo del tema {{tema}}", {
                tema: nombreTema,
              })}
              onLoad={(e) =>
                setMedidas({
                  src,
                  ancho: e.currentTarget.naturalWidth,
                  alto: e.currentTarget.naturalHeight,
                })
              }
              className="size-full object-contain"
            />
          ) : (
            <p className="flex size-full items-center justify-center p-4 text-sm text-jw-texto-suave">
              {t("preview_sin_imagen", "Este tema no tiene foto de fondo.")}
            </p>
          )}

          <button
            type="button"
            onClick={anterior}
            aria-label={t("visor_anterior", "Dispositivo anterior")}
            className={`${CLASE_REDONDO} start-2`}
          >
            <ChevronLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={siguiente}
            aria-label={t("visor_siguiente", "Dispositivo siguiente")}
            className={`${CLASE_REDONDO} end-2`}
          >
            <ChevronRight className="size-5 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>

        {/* Selector de horario */}
        <div
          role="radiogroup"
          aria-label={t("visor_horario", "Horario")}
          className="grid grid-cols-3 gap-1 rounded-control bg-jw-fondo-campo p-1"
        >
          {HORARIOS.map((horario, idx) => {
            const activo = posHorario === idx;
            return (
              <button
                key={horario}
                type="button"
                role="radio"
                aria-checked={activo}
                onClick={() => setPosHorario(idx)}
                className={`min-h-10 rounded-lg px-2 py-1.5 text-sm transition ${
                  activo
                    ? "border border-jw-borde-control bg-jw-card font-semibold text-jw-text-main shadow-tarjeta"
                    : "border border-transparent font-medium text-jw-texto-suave hover:text-jw-text-main"
                }`}
              >
                {nombresHorario[idx]}
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default VisorImagen;
