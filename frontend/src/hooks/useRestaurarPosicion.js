/**
 * ARCHIVO: useRestaurarPosicion.js
 * UBICACIÓN: frontend/src/hooks/useRestaurarPosicion.js
 * DESCRIPCIÓN: Recuerda hasta dónde bajó la persona en una pantalla y, cuando
 * VUELVE a ella (con un botón "Volver a ..." o con el botón "atrás" del
 * navegador), la deja en el mismo lugar en vez de arriba de todo. Sirve, por
 * ejemplo, para volver a "Cargos de la congregación" justo donde estaba el
 * botón "Cargar una persona nueva".
 *
 * Cómo funciona:
 *  - Mientras la pantalla está abierta, guarda la posición del scroll en
 *    sessionStorage (clave propia de la pantalla).
 *  - Al volver (la navegación trae `state.restaurarScroll`, que ponen
 *    BotonVolver y los avisos de "alta hecha", o es un "atrás" del navegador),
 *    espera a que la pantalla tenga sus datos (`listo`) y baja hasta esa
 *    posición. Entrar desde el menú NO la restaura: empieza desde arriba
 *    (ScrollArriba).
 *
 * Uso (antes de cualquier return temprano del componente):
 *   useRestaurarPosicion("scroll:cargos", !cargando && !!datos.data);
 *
 * Props: clave (texto único por pantalla), listo (true cuando ya está todo
 * dibujado; antes de eso la pantalla es más corta y no se podría bajar).
 */

import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

export function useRestaurarPosicion(clave, listo) {
  const location = useLocation();
  const tipo = useNavigationType();

  // Se lee UNA vez al abrir la pantalla, antes de que el scroll a "arriba" de
  // ScrollArriba pise el valor guardado.
  const [pendiente] = useState(() => {
    if (!location.state?.restaurarScroll && tipo !== "POP") return null;
    try {
      const guardado = sessionStorage.getItem(clave);
      const y = guardado === null ? NaN : Number(guardado);
      return Number.isFinite(y) && y > 0 ? y : null;
    } catch {
      return null;
    }
  });
  const hecho = useRef(false);

  // Guarda la posición mientras la pantalla está abierta.
  useEffect(() => {
    const guardar = () => {
      try {
        sessionStorage.setItem(clave, String(window.scrollY));
      } catch {
        /* sin almacenamiento: simplemente no se recuerda */
      }
    };
    window.addEventListener("scroll", guardar, { passive: true });
    return () => window.removeEventListener("scroll", guardar);
  }, [clave]);

  // Baja hasta la posición guardada cuando la pantalla ya tiene sus datos.
  useEffect(() => {
    if (!listo || hecho.current || pendiente === null) return;
    hecho.current = true;
    const id = requestAnimationFrame(() =>
      window.scrollTo({ top: pendiente, left: 0, behavior: "instant" }),
    );
    return () => cancelAnimationFrame(id);
  }, [listo, pendiente]);
}
