/**
 * ARCHIVO: PersonAvatar.jsx
 * UBICACIÓN: frontend/src/components/superadmins/PersonAvatar.jsx
 * DESCRIPCIÓN: Círculo con la foto de perfil de una persona. Si no tiene foto,
 * o la foto no se puede cargar, muestra sus iniciales. La dirección de la foto
 * se arma con lib/profileImage.js (misma regla que el menú lateral).
 *
 * Uso: <PersonAvatar key={fotoUrl} nombre="GARCIA Elías" fotoUrl="perfil_41.jpg" />
 * (con `key` igual a la foto, para que un cambio de foto reintente la carga).
 *
 * Props: nombre, fotoUrl, ancho (ancho pedido de la imagen, por defecto 120),
 * className (tamaño del círculo y de las iniciales; por defecto h-16 w-16 text-lg).
 * Solo usa variables de tema (jw-*).
 */

import { useState } from "react";
import { profileImageUrl } from "../../lib/profileImage";

const iniciales = (nombre) =>
  (nombre || "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join("")
    .toUpperCase();

function PersonAvatar({
  nombre,
  fotoUrl,
  ancho = 120,
  className = "h-16 w-16 text-lg",
}) {
  const [fallo, setFallo] = useState(false);
  const url = profileImageUrl(fotoUrl, ancho);

  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-jw-borde-control bg-jw-body font-semibold text-jw-text-main shadow-tarjeta ${className}`}
    >
      {url && !fallo ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          onError={() => setFallo(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        iniciales(nombre)
      )}
    </span>
  );
}

export default PersonAvatar;
