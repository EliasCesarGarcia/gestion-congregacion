/**
 * ARCHIVO: profileImage.js
 * UBICACIÓN: frontend/src/lib/profileImage.js
 * DESCRIPCIÓN: Arma la dirección de la foto de perfil de una persona a partir
 * del valor guardado en la base (`foto_url`). Es la misma regla que usa el
 * menú lateral (Navbar.jsx):
 *  - "/avatars/..." (avatar institucional local) o "http..." (dirección
 *    completa): se usa tal cual.
 *  - Cualquier otro valor (por ejemplo "perfil_41.jpg") es un archivo del
 *    almacenamiento público de Supabase (carpeta People_profile): se arma la
 *    dirección y se pide en formato WebP con el ancho indicado.
 * Sin foto devuelve null (la pantalla muestra las iniciales).
 */

const CARPETA_FOTOS =
  "https://zigdywbtvyvubgnziwtn.supabase.co/storage/v1/object/public/People_profile";

export function profileImageUrl(fotoUrl, ancho = 120) {
  if (!fotoUrl) return null;
  if (fotoUrl.startsWith("/avatars/") || fotoUrl.startsWith("http")) {
    return fotoUrl;
  }
  return `${CARPETA_FOTOS}/${encodeURIComponent(fotoUrl)}?width=${ancho}&quality=80&format=webp`;
}
