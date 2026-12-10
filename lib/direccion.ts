/**
 * Dirección donde el equipo va a medir (2026-12-10). La pide la página de pago antes de cobrar el
 * diseño, y la puede escribir el asesor en la ficha. Función pura: sirve en el navegador y en el servidor.
 */
export const DIRECCION_MAX = 300;
export const ERROR_DIRECCION = "Escribe la dirección donde vamos a medir: calle o carrera, número y barrio.";

/** Devuelve la dirección limpia (un solo renglón, sin caracteres invisibles) o null si no sirve. */
export function limpiarDireccion(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const limpia = v.replace(/[\p{C}\s]+/gu, " ").trim();
  return limpia.length >= 8 && limpia.length <= DIRECCION_MAX ? limpia : null;
}
