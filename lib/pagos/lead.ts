/**
 * Cobro de un lead por su enlace secreto (`leads.pago_token`). Solo servidor (llave secreta).
 * Devuelve lo mínimo para mostrar al cliente: producto, ciudad y el siguiente cobro. Nada personal.
 */
import { ERROR_DIRECCION, limpiarDireccion } from "@/lib/direccion";
import { clienteSistema } from "@/lib/supabase/servidor";
import { obtenerPrecios } from "@/lib/precios/fuente";
import { CIUDADES_ACTIVAS, type CiudadActiva, type Producto } from "@/lib/precios/tipos";
import { siguienteCobro, sumarPagado, type SiguienteCobro, type TipoCobro } from "./calcular";
import { buscarOrdenAbierta, borrarOrdenSinPago, crearOrdenId, guardarOrdenNueva, ponerPreferencia } from "./ordenes";
import { crearPreferencia } from "./preferencia";
import { cobroPermitido } from "./tope";

export const TOKEN = /^[0-9a-f]{64}$/;

const NOMBRE_PRODUCTO: Record<string, string> = {
  cocina: "cocina",
  closet: "closet",
  mueble_bano: "mueble de baño",
  centro_entretenimiento: "centro de entretenimiento",
  puerta: "puerta",
  escritorio: "escritorio",
};
export const nombreProducto = (p: string) => NOMBRE_PRODUCTO[p] ?? p;

const TITULO: Record<TipoCobro, string> = { diseno: "Diseño de", anticipo: "Anticipo de", saldo: "Saldo de" };
export const tituloCobro = (tipo: TipoCobro, producto: string) => `${TITULO[tipo]} ${nombreProducto(producto)} — Hechomadera`;

/** Lo que Operflow mandó y el cliente puede ver (W8, contrato O7). Sin datos personales. */
export type ProyectoCliente = {
  valorFinal: number | null;
  propuestaVence: string | null;
  urlPropuesta: string | null;
  urlRender: string | null;
  renderVence: string | null;
  ajuste: { valor: number | null; url: string; vence: string | null } | null;
  noAprobo: boolean;
};

export type CobroLead = { leadId: string; producto: Producto; ciudad: string; cobro: SiguienteCobro; esPrueba: boolean; proyecto: ProyectoCliente | null; clienteId: string | null; tieneDireccion: boolean };

type Fila = {
  id: string;
  producto: Producto;
  ciudad: string;
  pago_estado: "nada" | "diseno" | "anticipo" | "saldo";
  estado: string;
  valor_final: number | null;
  valor_final_medido: number | null;
  saldo_habilitado_at: string | null;
  operflow_estado: string | null;
  operflow_url_propuesta: string | null;
  operflow_propuesta_vence_en: string | null;
  operflow_url_render: string | null;
  operflow_render_vence_en: string | null;
  operflow_url_ajuste: string | null;
  operflow_valor_ajustado: number | null;
  operflow_ajuste_estado: string | null;
  operflow_ajuste_vence_en: string | null;
  es_prueba: boolean;
  cliente_id: string | null;
  clientes: { datos_borrados_at: string | null; direccion?: string | null } | null;
  pagos: { tipo: string; monto: number; cuenta: boolean; estado: string; resuelto_at: string | null; monto_devuelto: number }[];
};

/** Por el código del enlace (cliente) o por el id del lead (panel, ya revisado el permiso). */
export async function leerCobroLead(token: string, { porId = false } = {}): Promise<CobroLead | null> {
  if (porId ? !/^[0-9a-f-]{36}$/.test(token) : !TOKEN.test(token)) return null;
  const { data } = await clienteSistema()
    .from("leads")
    .select("id, producto, ciudad, pago_estado, estado, valor_final, valor_final_medido, saldo_habilitado_at, operflow_estado, operflow_url_propuesta, operflow_propuesta_vence_en, operflow_url_render, operflow_render_vence_en, operflow_url_ajuste, operflow_valor_ajustado, operflow_ajuste_estado, operflow_ajuste_vence_en, es_prueba, cliente_id, clientes(datos_borrados_at, direccion), pagos(tipo, monto, cuenta, estado, resuelto_at, monto_devuelto)")
    .eq(porId ? "id" : "pago_token", token)
    .maybeSingle<Fila>();
  if (!data || !CIUDADES_ACTIVAS.includes(data.ciudad as CiudadActiva)) return null;
  const { tablas, origen } = await obtenerPrecios();
  const cobro = siguienteCobro(
    {
      producto: data.producto,
      pago_estado: data.pago_estado,
      estado: data.estado,
      valor_final: data.valor_final == null ? null : Number(data.valor_final),
      valor_final_medido: data.valor_final_medido == null ? null : Number(data.valor_final_medido),
      saldo_habilitado: Boolean(data.saldo_habilitado_at),
      operflow_estado: data.operflow_estado,
      datos_borrados: Boolean(data.clientes?.datos_borrados_at),
      pago_en_revision: (data.pagos ?? []).some((p) => (p.estado === "devuelto" || p.estado === "revisar") && !p.resuelto_at),
      sin_precios: origen[data.ciudad as CiudadActiva] !== "supabase",
    },
    tablas[data.ciudad as CiudadActiva],
    sumarPagado(data.pagos ?? []),
  );
  return {
    leadId: data.id,
    producto: data.producto,
    ciudad: data.ciudad,
    cobro,
    esPrueba: data.es_prueba === true,
    proyecto: proyectoCliente(data),
    clienteId: data.cliente_id ?? null,
    tieneDireccion: Boolean(data.clientes?.direccion),
  };
}

/** Código del enlace de pago de un lead recién creado (para el botón del configurador). */
export async function tokenDePago(leadId: string): Promise<string | null> {
  try {
    const { data } = await clienteSistema().from("leads").select("pago_token").eq("id", leadId).maybeSingle<{ pago_token: string }>();
    return data?.pago_token && TOKEN.test(data.pago_token) ? data.pago_token : null;
  } catch {
    return null;
  }
}

/**
 * Enlace de pago del lead al que pertenece una orden (para "Intentar de nuevo" en /pago/resultado).
 * null si la orden es de la tienda o no existe. El número de orden es aleatorio (no se puede adivinar).
 */
export async function tokenDeOrden(ordenId: string | undefined): Promise<string | null> {
  if (!ordenId || !/^ord_[a-z0-9]{1,20}_[0-9a-f]{16}$/.test(ordenId)) return null;
  try {
    const { data } = await clienteSistema().from("ordenes").select("lead_id").eq("id", ordenId).maybeSingle<{ lead_id: string | null }>();
    return data?.lead_id ? await tokenDePago(data.lead_id) : null;
  } catch {
    return null;
  }
}

export type ResultadoCobro = { ok: true; url: string } | { ok: false; status: number; error: string };

/**
 * Crea (o reusa) la orden del siguiente cobro y devuelve el enlace de Mercado Pago.
 * El diseño no se cobra sin la dirección donde el equipo va a medir (2026-12-10).
 */
export async function iniciarCobroLead(token: string, direccion?: unknown): Promise<ResultadoCobro> {
  const info = await leerCobroLead(token);
  if (!info) return { ok: false, status: 404, error: "Este enlace de pago no existe." };
  if (!info.cobro.ok) return { ok: false, status: 409, error: "No hay un pago pendiente en este enlace." };
  const { tipo, monto } = info.cobro;
  const items = [{ title: tituloCobro(tipo, info.producto), quantity: 1, unit_price: monto, currency_id: "COP" as const }];
  // El tope se revisa también antes de reusar un cobro abierto (pudo crearse antes del tope).
  if (!cobroPermitido(items).ok) return { ok: false, status: 403, error: "Cobro bloqueado: supera el tope de prueba." };

  if (tipo === "diseno" && (direccion !== undefined || !info.tieneDireccion)) {
    const limpia = limpiarDireccion(direccion);
    if (!limpia) return { ok: false, status: 400, error: ERROR_DIRECCION };
    if (!(await guardarDireccion(info.clienteId, limpia))) {
      return { ok: false, status: 500, error: "No pudimos guardar la dirección. Intenta de nuevo." };
    }
  }

  const abierta = await buscarOrdenAbierta(info.leadId, tipo, monto);
  if (abierta) return { ok: true, url: abierta.url };

  const id = crearOrdenId();
  if (!(await guardarOrdenNueva({ id, tipo, lead_id: info.leadId, referencia: null, items }))) {
    return { ok: false, status: 500, error: "No pudimos preparar el pago. Intenta de nuevo." };
  }
  const pref = await crearPreferencia({ ordenId: id, items });
  if (!pref.ok) {
    await borrarOrdenSinPago(id);
    return { ok: false, status: pref.status, error: pref.error };
  }
  await ponerPreferencia(id, pref.preferenciaId, pref.url);
  return { ok: true, url: pref.url };
}

async function guardarDireccion(clienteId: string | null, direccion: string): Promise<boolean> {
  if (!clienteId) return false;
  const { data, error } = await clienteSistema()
    .from("clientes")
    .update({ direccion })
    .eq("id", clienteId)
    .is("datos_borrados_at", null)
    .select("id");
  return !error && Boolean(data?.length);
}

const vigente = (iso: string | null) => !iso || new Date(iso).getTime() > Date.now();

/** Propuesta, render y ajuste de medidas que el cliente puede ver en su enlace. null si no hay nada. */
export function proyectoCliente(d: Pick<
  Fila,
  | "estado"
  | "valor_final"
  | "operflow_estado"
  | "operflow_url_propuesta"
  | "operflow_propuesta_vence_en"
  | "operflow_url_render"
  | "operflow_render_vence_en"
  | "operflow_url_ajuste"
  | "operflow_valor_ajustado"
  | "operflow_ajuste_estado"
  | "operflow_ajuste_vence_en"
  | "clientes"
>): ProyectoCliente | null {
  if (d.clientes?.datos_borrados_at) return null;
  const noAprobo = d.estado === "no_aprobo" || d.operflow_estado === "no_aprobado";
  const conPropuesta = !noAprobo && d.valor_final != null && d.estado === "propuesta_enviada";
  const urlRender = d.operflow_url_render && vigente(d.operflow_render_vence_en) ? d.operflow_url_render : null;
  const ajuste =
    d.operflow_ajuste_estado === "por_responder" && d.operflow_url_ajuste && vigente(d.operflow_ajuste_vence_en) && !noAprobo
      ? { valor: d.operflow_valor_ajustado == null ? null : Number(d.operflow_valor_ajustado), url: d.operflow_url_ajuste, vence: d.operflow_ajuste_vence_en }
      : null;
  if (!conPropuesta && !urlRender && !ajuste) return null;
  return {
    valorFinal: conPropuesta ? Number(d.valor_final) : null,
    propuestaVence: conPropuesta ? d.operflow_propuesta_vence_en : null,
    urlPropuesta: conPropuesta ? d.operflow_url_propuesta : null,
    urlRender,
    renderVence: urlRender ? d.operflow_render_vence_en : null,
    ajuste,
    noAprobo,
  };
}
