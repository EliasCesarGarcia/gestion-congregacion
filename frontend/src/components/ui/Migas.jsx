/**
 * ARCHIVO: Migas.jsx
 * UBICACIÓN: frontend/src/components/ui/Migas.jsx
 * DESCRIPCIÓN: Ruta de migas ("Configuración › Administración del sitio ›
 * Congregaciones") para volver atrás sin usar el menú. Se dibuja como una
 * píldora con fondo SÓLIDO de tarjeta, así se lee sobre la foto de cualquier
 * tema y horario. Solo usa variables de tema (jw-*).
 *
 * Reglas del proyecto: texto alineado al inicio; propiedades lógicas; el
 * separador se espeja en idiomas de derecha a izquierda (rtl:rotate-180).
 *
 * Uso:
 *   <Migas
 *     items={[
 *       { label: t("nav_config", "Configuración") },                 // sin "to": solo texto
 *       { label: t("nav_config_sitio", "Administración del sitio"), to: "/admin/sitio" },
 *       { label: t("nav_admin_cargos", "Cargos de la congregación") }, // la última es la página actual
 *     ]}
 *   />
 *
 * Props: items (lista de { label, to? }; la última es la página actual y no
 * es un enlace), className.
 */

import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react";

function Migas({ items, className = "" }) {
  const { t } = useTranslation();
  if (!items || items.length === 0) return null;

  return (
    <nav
      aria-label={t("migas_aria", "Ruta de navegación")}
      className={`text-start ${className}`}
    >
      <ol className="inline-flex flex-wrap items-center gap-x-1 gap-y-0.5 rounded-full border border-jw-borde-suave bg-jw-card px-3 py-1.5 text-xs text-jw-text-main shadow-tarjeta">
        {items.map((item, i) => {
          const esUltima = i === items.length - 1;
          return (
            <li key={`${i}-${item.label}`} className="inline-flex items-center gap-1">
              {esUltima ? (
                <span aria-current="page" className="font-semibold">
                  {item.label}
                </span>
              ) : item.to ? (
                <Link
                  to={item.to}
                  className="rounded-sm text-jw-texto-suave underline-offset-2 transition-colors hover:text-jw-text-main hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jw-foco"
                >
                  {item.label}
                </Link>
              ) : (
                <span className="text-jw-texto-suave">{item.label}</span>
              )}
              {!esUltima && (
                <ChevronRight
                  className="w-3.5 h-3.5 shrink-0 text-jw-texto-tenue rtl:rotate-180"
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default Migas;
