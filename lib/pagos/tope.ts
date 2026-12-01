/**
 * Tope de cada cobro con Mercado Pago (decisión de Alberto, 2026-12-01): mientras se prueba con su
 * tarjeta real, ningún cobro puede pasar de $1.000 COP, venga de donde venga (diseño, anticipo,
 * saldo, tienda o página de prueba).
 *
 * Es "a prueba de olvidos": si la variable no existe, el tope vale $1.000. Solo se quita con
 * COBRO_TOPE_COP=sin_tope (cuando Alberto lance los cobros reales). Un valor raro también deja
 * el tope en $1.000: nunca se abre por error.
 */
export const TOPE_POR_DEFECTO_COP = 1000;

/** El tope vigente en pesos, o null si Alberto lo quitó (COBRO_TOPE_COP=sin_tope). */
export function topeCobroCOP(): number | null {
  const v = (process.env.COBRO_TOPE_COP ?? "").trim().toLowerCase();
  if (v === "sin_tope") return null;
  if (/^[0-9]{1,7}$/.test(v)) {
    const n = Number(v);
    // Solo se acepta un tope más bajo que el de prueba (nunca uno más alto).
    if (n > 0 && n <= TOPE_POR_DEFECTO_COP) return n;
  }
  return TOPE_POR_DEFECTO_COP;
}

/** Total de los ítems de un cobro, en pesos. NaN si algún ítem es raro (se trata como bloqueado). */
export function totalItems(items: { unit_price: number; quantity: number }[]): number {
  let total = 0;
  for (const i of items) {
    if (!Number.isSafeInteger(i.unit_price) || !Number.isSafeInteger(i.quantity) || i.unit_price <= 0 || i.quantity <= 0) return NaN;
    total += i.unit_price * i.quantity;
  }
  return items.length ? total : NaN;
}

/** ¿Se puede crear este cobro? Falso si supera el tope o si el total es raro. */
export function cobroPermitido(items: { unit_price: number; quantity: number }[]): { ok: true } | { ok: false; tope: number | null } {
  const total = totalItems(items);
  const tope = topeCobroCOP();
  if (!Number.isFinite(total)) return { ok: false, tope };
  if (tope !== null && total > tope) return { ok: false, tope };
  return { ok: true };
}
