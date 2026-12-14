/**
 * Ciudades que Operflow acepta (contrato v0.4, mensaje A):
 *   GET {OPERFLOW_URL}/api/v1/ciudades  →  { "ciudades": ["Barranquilla", "Santa Marta"] }
 * Una ciudad que Operflow no tenga activa hace fallar el mensaje A con 400. Por eso la web ofrece
 * solo sus ciudades activas que Operflow también tiene. Si Operflow no responde, la web sigue con su
 * propia lista (no se cae el configurador) y gerencia lo ve en /admin/precios.
 */
import { CIUDADES_ACTIVAS, type CiudadActiva } from "@/lib/precios/tipos";

/** Minúsculas y sin tildes: Operflow compara así. */
export const normalizarCiudad = (c: string) =>
  c
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

/** Lista de Operflow, o null si no está conectado o respondió algo raro. Se guarda 10 minutos. */
export async function ciudadesOperflow(): Promise<string[] | null> {
  const base = (process.env.OPERFLOW_URL ?? "").replace(/\/$/, "");
  const clave = process.env.OPERFLOW_API_KEY;
  if (!base || !clave) return null;
  try {
    const res = await fetch(`${base}/api/v1/ciudades`, {
      headers: { Authorization: `Bearer ${clave}` },
      signal: AbortSignal.timeout(5_000),
      redirect: "error",
      next: { revalidate: 600 },
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as { ciudades?: unknown } | null;
    const lista = json?.ciudades;
    if (!Array.isArray(lista)) return null;
    return lista.filter((c): c is string => typeof c === "string" && c.trim().length > 0 && c.length <= 80).slice(0, 100);
  } catch {
    return null;
  }
}

export type CiudadesOfrecidas = {
  /** Las que el cliente puede elegir. */
  ciudades: CiudadActiva[];
  /** Ciudades activas de la web que Operflow no tiene (gerencia debe activarlas en Operflow o quitarlas aquí). */
  faltanEnOperflow: CiudadActiva[];
  /** true si se pudo consultar a Operflow. */
  consultado: boolean;
};

/** Cruce de la lista de la web con la de Operflow (función pura, para probarla sin red). */
export function cruzarCiudades(deOperflow: string[] | null): CiudadesOfrecidas {
  if (!deOperflow) return { ciudades: [...CIUDADES_ACTIVAS], faltanEnOperflow: [], consultado: false };
  const enOperflow = new Set(deOperflow.map(normalizarCiudad));
  const comunes = CIUDADES_ACTIVAS.filter((c) => enOperflow.has(normalizarCiudad(c)));
  const faltan = CIUDADES_ACTIVAS.filter((c) => !enOperflow.has(normalizarCiudad(c)));
  // Si no queda ninguna en común, no se deja el configurador vacío: se ofrece la lista de la web y
  // gerencia ve el aviso (el mensaje A de esas ciudades fallaría hasta que Operflow las active).
  return { ciudades: comunes.length ? comunes : [...CIUDADES_ACTIVAS], faltanEnOperflow: faltan, consultado: true };
}

export async function ciudadesOfrecidas(): Promise<CiudadesOfrecidas> {
  return cruzarCiudades(await ciudadesOperflow());
}
