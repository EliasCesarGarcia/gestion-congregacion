/**
 * ARCHIVO: EncabezadoPagina.jsx
 * UBICACIÓN: frontend/src/components/ui/EncabezadoPagina.jsx
 * DESCRIPCIÓN: Encabezado estándar de cada página: una tarjeta con el título,
 * una descripción corta y, si hace falta, los botones de acción. Reemplaza a
 * los títulos y párrafos que estaban sueltos sobre la foto del tema (y que
 * no se leían). Usa solo variables de tema (jw-*).
 *
 * Reglas del proyecto: el título y el subtítulo van centrados (únicos textos
 * que pueden ir así); los botones se acomodan debajo, centrados y con salto de
 * línea en pantallas angostas.
 *
 * Uso:
 *   <EncabezadoPagina
 *     titulo={t("personas_titulo", "Personas")}
 *     descripcion={t("personas_desc", "Altas, bajas y datos de las personas.")}
 *     icono={Users}
 *     acciones={<Boton icono={Plus}>{t("personas_nueva", "Nueva persona")}</Boton>}
 *   />
 *
 * Props: titulo (obligatorio), descripcion, icono (componente de lucide-react),
 * acciones (botones), children (contenido extra dentro de la tarjeta, por
 * ejemplo los filtros), className.
 */

import Tarjeta from "./Tarjeta";

function EncabezadoPagina({
  titulo,
  descripcion,
  icono: Icono,
  acciones,
  children,
  className = "",
}) {
  return (
    <Tarjeta className={`space-y-3 ${className}`}>
      <header className="flex flex-col items-center gap-1.5 text-center">
        {Icono && (
          <span className="inline-flex size-11 items-center justify-center rounded-control bg-jw-navy text-jw-text-light">
            <Icono className="w-6 h-6" aria-hidden="true" />
          </span>
        )}
        <h1 className="text-xl font-semibold tracking-tight text-jw-text-main">
          {titulo}
        </h1>
        {descripcion && (
          <p className="max-w-prose text-sm text-jw-texto-suave">
            {descripcion}
          </p>
        )}
      </header>

      {acciones && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {acciones}
        </div>
      )}

      {children}
    </Tarjeta>
  );
}

export default EncabezadoPagina;
