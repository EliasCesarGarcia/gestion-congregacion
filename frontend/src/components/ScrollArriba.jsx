/**
 * ARCHIVO: ScrollArriba.jsx
 * UBICACIÓN: frontend/src/components/ScrollArriba.jsx
 * DESCRIPCIÓN: Al pasar a otra pantalla, la página empieza desde ARRIBA (antes
 * quedaba en la altura de la pantalla anterior y había que subir a mano). Vale
 * para todas las pantallas; App.jsx lo coloca una sola vez.
 *
 * Reglas: solo se mueve cuando cambia la ruta (no cuando cambian filtros o
 * parámetros de la misma pantalla) y no cuando se vuelve con el botón "atrás"
 * del navegador (ahí el navegador conserva el lugar donde estabas).
 * No dibuja nada.
 */

import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

function ScrollArriba() {
  const { pathname } = useLocation();
  const tipo = useNavigationType();
  const anterior = useRef(pathname);

  useEffect(() => {
    if (anterior.current === pathname) return;
    anterior.current = pathname;
    if (tipo === "POP") return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, tipo]);

  return null;
}

export default ScrollArriba;
