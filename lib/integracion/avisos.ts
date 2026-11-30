/**
 * Datos de los avisos B de Operflow (contrato O7/O7b, docs/CONTRATO-INTEGRACION.md).
 * Solo pasan a la base las claves conocidas, ya revisadas. Un monto mal formado se rechaza (400);
 * un enlace que no es https, una fecha inválida o un texto raro simplemente se descartan.
 */
export const EVENTOS_B = [
  "etapa_cambiada",
  "propuesta_lista",
  "valor_ajustado",
  "valor_aceptado",
  "entregado",
  "cancelado_tras_medicion",
  "cancelado",
  "no_aprobado",
  "reactivado",
] as const;
export type EventoB = (typeof EVENTOS_B)[number];

const MONTOS = ["valor_final", "anticipo", "valor_anterior", "pagado", "valor_ajustado"] as const;
const MAX_PESOS = 10_000_000_000;
const ENLACES = ["url_propuesta", "url_render", "url_ajuste"] as const;
const FECHAS = ["vence_en", "render_vence_en"] as const;

const esEntero = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);

export function limpiarDatosAviso(entrada: unknown): { datos: Record<string, string | number>; malos: string[] } {
  const d = (entrada && typeof entrada === "object" && !Array.isArray(entrada) ? entrada : {}) as Record<string, unknown>;
  const datos: Record<string, string | number> = {};
  const malos: string[] = [];
  const vacio = (v: unknown) => v === undefined || v === null;

  for (const c of MONTOS) {
    if (vacio(d[c])) continue;
    if (esEntero(d[c]) && (d[c] as number) >= 0 && (d[c] as number) <= MAX_PESOS) datos[c] = d[c] as number;
    else malos.push(c);
  }
  // El saldo puede ser negativo (el cliente pagó de más).
  if (!vacio(d.saldo)) {
    if (esEntero(d.saldo) && Math.abs(d.saldo) <= MAX_PESOS) datos.saldo = d.saldo;
    else malos.push("saldo");
  }
  if (!vacio(d.anticipo_pct)) {
    if (typeof d.anticipo_pct === "number" && d.anticipo_pct >= 0 && d.anticipo_pct <= 100) datos.anticipo_pct = d.anticipo_pct;
    else malos.push("anticipo_pct");
  }
  if (esEntero(d.orden) && d.orden >= 0 && d.orden <= 1000) datos.orden = d.orden;

  for (const c of ENLACES) {
    const v = d[c];
    if (typeof v === "string" && v.length <= 500 && /^https:\/\/[^\s]+$/.test(v)) {
      try {
        if (new URL(v).protocol === "https:") datos[c] = v;
      } catch {
        // enlace inválido: se descarta
      }
    }
  }
  for (const c of FECHAS) {
    const v = d[c];
    if (typeof v === "string" && v.length <= 40 && !Number.isNaN(new Date(v).getTime())) datos[c] = new Date(v).toISOString();
  }
  const corto = (v: unknown, n: number, patron = /^[\p{L}\p{N} _.:-]+$/u) =>
    typeof v === "string" && v.trim() && v.length <= n && patron.test(v.trim()) ? v.trim() : null;
  const clave = corto(d.etapa_clave, 40);
  if (clave) datos.etapa_clave = clave;
  const ajuste = corto(d.ajuste_id, 120);
  if (ajuste) datos.ajuste_id = ajuste;
  if (d.desde === "app" || d.desde === "web") datos.desde = d.desde;
  const antes = corto(d.antes, 40);
  if (antes) datos.antes = antes;
  return { datos, malos };
}
