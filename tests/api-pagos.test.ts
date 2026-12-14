/**
 * W5 · Rutas de pagos y de Operflow con Mercado Pago y la base simulados.
 * Lo importante: el monto lo da la API de Mercado Pago (no el aviso), los errores pasajeros
 * piden reintento (500), los avisos de Operflow sin firma se rechazan y el navegador nunca fija precios.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import products from "@/content/products.json";
import { firmarOperflow } from "@/lib/integracion/firma";

const llamadas = { rpc: [] as { fn: string; args: Record<string, unknown> }[], inserts: [] as { tabla: string; fila: unknown }[] };
let respuestaRpc: { data: unknown; error: unknown } = { data: { ok: true }, error: null };
let pagoMP: { ok: true; payment: Record<string, unknown> } | { ok: false; status: number; error: string };
const enviarPendientes = vi.fn(async () => ({ enviados: 0, pendientes: 1, fallidos: 0, conectado: false }));
const crearPreferencia = vi.fn(async () => ({ ok: true as const, preferenciaId: "pref-1", url: "https://mp.test/pagar" }));

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: (fn: () => unknown) => fn() }));
vi.mock("@/lib/mercadopago", async (orig) => ({
  ...(await orig<typeof import("@/lib/mercadopago")>()),
  fetchMercadoPagoPayment: async () => pagoMP,
}));
vi.mock("@/lib/integracion/salida", () => ({ enviarPendientes }));
const vencerCobrosAbiertos = vi.fn(async () => undefined);
const vencerPreferencia = vi.fn(async () => true);
const ordenGuardada = vi.hoisted(() => ({ preferencia: null as string | null }));
vi.mock("@/lib/pagos/preferencia", () => ({ crearPreferencia, vencerCobrosAbiertos, vencerPreferencia }));
vi.mock("@/lib/email-notifications", () => ({
  avisarPagoLead: vi.fn(async () => undefined),
  avisarPagoParaRevisar: vi.fn(async () => undefined),
  sendPaymentConfirmationToBuyer: vi.fn(async () => undefined),
  sendNewOrderAlertToSeller: vi.fn(async () => undefined),
  avisarGerenciaOperflow: vi.fn(async () => undefined),
  avisarClienteOperflow: vi.fn(async () => true),
}));
const sesion = vi.hoisted(() => ({ rol: null as string | null }));
vi.mock("@/lib/sesion", () => ({
  exigirGerencia: async () => (sesion.rol === "gerencia" ? null : new Response(null, { status: 401 })),
  rolActual: async () => sesion.rol,
}));
vi.mock("@/lib/supabase/servidor", () => ({
  clienteSistema: () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => (llamadas.rpc.push({ fn, args }), respuestaRpc),
    from: (tabla: string) => {
      const q: Record<string, unknown> = {
        insert: async (fila: unknown) => (llamadas.inserts.push({ tabla, fila }), { error: null }),
        update: () => q,
        delete: () => q,
        select: () => q,
        eq: () => q,
        is: () => q,
        maybeSingle: async () => ({ data: tabla === "ordenes" && ordenGuardada.preferencia ? { preferencia_id: ordenGuardada.preferencia } : null, error: null }),
        then: (r: (v: unknown) => unknown) => r({ data: null, error: null }),
      };
      return q;
    },
  }),
}));

const aviso = (cuerpo: object, headers: Record<string, string> = {}) =>
  new Request("http://local/api/payments/mercadopago/webhook", { method: "POST", body: JSON.stringify(cuerpo), headers });

beforeEach(() => {
  llamadas.rpc.length = 0;
  llamadas.inserts.length = 0;
  enviarPendientes.mockClear();
  crearPreferencia.mockClear();
  respuestaRpc = { data: { ok: true, nuevo_aprobado: false }, error: null };
  vi.stubEnv("MERCADOPAGO_WEBHOOK_ENFORCE", "");
  vi.stubEnv("VERCEL_ENV", "production");
  sesion.rol = null;
});
afterEach(() => vi.unstubAllEnvs());

describe("webhook de Mercado Pago", () => {
  it("usa el monto y la orden que dice la API de Mercado Pago, no el aviso", async () => {
    pagoMP = { ok: true, payment: { id: 555, status: "approved", external_reference: "ord_abc123", transaction_amount: 300000, currency_id: "COP" } };
    respuestaRpc = { data: { ok: true, nuevo_aprobado: true, tipo: "diseno", lead_id: "lead-1" }, error: null };
    const { POST } = await import("@/app/api/payments/mercadopago/webhook/route");
    const r = await POST(aviso({ type: "payment", data: { id: "555" }, transaction_amount: 1 }));
    expect(r.status).toBe(200);
    expect(llamadas.rpc[0]).toMatchObject({ fn: "registrar_pago", args: { p_orden_id: "ord_abc123", p_mp_pago_id: 555, p_monto: 300000, p_moneda: "COP" } });
    expect(enviarPendientes).toHaveBeenCalledWith({ leadId: "lead-1" });
    expect(llamadas.inserts.find((i) => i.tabla === "eventos_pago")).toBeTruthy();
  });

  it("si Mercado Pago o la base fallan de forma pasajera, responde 500 para que reintente", async () => {
    const { POST } = await import("@/app/api/payments/mercadopago/webhook/route");
    pagoMP = { ok: false, status: 502, error: "caído" };
    expect((await POST(aviso({ type: "payment", data: { id: "556" } }))).status).toBe(500);
    pagoMP = { ok: true, payment: { id: 556, status: "approved", external_reference: "ord_abc123", transaction_amount: 1, currency_id: "COP" } };
    respuestaRpc = { data: null, error: { code: "57014" } };
    expect((await POST(aviso({ type: "payment", data: { id: "556" } }))).status).toBe(500);
  });

  it("un pago que no existe o sin orden nuestra se registra y responde 200 sin tocar la base", async () => {
    const { POST } = await import("@/app/api/payments/mercadopago/webhook/route");
    pagoMP = { ok: false, status: 404, error: "no existe" };
    expect((await POST(aviso({ type: "payment", data: { id: "557" } }))).status).toBe(200);
    pagoMP = { ok: true, payment: { id: 557, status: "approved", external_reference: "tienda-vieja" } };
    expect((await POST(aviso({ type: "payment", data: { id: "557" } }))).status).toBe(200);
    expect(llamadas.rpc).toHaveLength(0);
  });

  it("otros eventos o ids raros no consultan nada", async () => {
    const { POST } = await import("@/app/api/payments/mercadopago/webhook/route");
    expect((await POST(aviso({ type: "merchant_order", data: { id: "1" } }))).status).toBe(200);
    expect((await POST(aviso({ type: "payment", data: { id: "abc" } }))).status).toBe(200);
    expect(llamadas.rpc).toHaveLength(0);
  });

  it("con la firma obligatoria, un aviso sin firma se rechaza", async () => {
    vi.stubEnv("MERCADOPAGO_WEBHOOK_ENFORCE", "true");
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "s");
    const { POST } = await import("@/app/api/payments/mercadopago/webhook/route");
    expect((await POST(aviso({ type: "payment", data: { id: "558" } }))).status).toBe(401);
  });
});

describe("cobro de la tienda", () => {
  const pedir = async (body: object) => {
    const { POST } = await import("@/app/api/payments/mercadopago/preference/route");
    return POST(new Request("http://local/api/payments/mercadopago/preference", { method: "POST", body: JSON.stringify(body) }));
  };

  it("el precio sale del catálogo del servidor aunque el navegador mande otro", async () => {
    const p = (products as { id: string; priceCOP: number }[])[0];
    const r = await pedir({ producto: p.id, unit_price: 1, title: "x" });
    expect(r.status).toBe(200);
    const orden = llamadas.inserts.find((i) => i.tabla === "ordenes")?.fila as { total_cop: number; tipo: string };
    expect(orden).toMatchObject({ tipo: "tienda", total_cop: p.priceCOP });
  });

  it("producto desconocido o precio a mano: 400", async () => {
    expect((await pedir({ title: "Algo", unit_price: 1000 })).status).toBe(400);
    expect((await pedir({ producto: "no-existe" })).status).toBe(400);
    expect(crearPreferencia).not.toHaveBeenCalled();
  });

  it("la prueba de pago es solo para gerencia", async () => {
    expect((await pedir({ prueba: true })).status).toBe(401);
  });
});

describe("enlace de pago del lead", () => {
  it("un código que no tiene la forma correcta: 404 sin tocar la base", async () => {
    const { POST } = await import("@/app/api/pagos/lead/route");
    const r = await POST(new Request("http://local/api/pagos/lead", { method: "POST", body: JSON.stringify({ token: "123" }) }));
    expect(r.status).toBe(404);
    expect(llamadas.rpc).toHaveLength(0);
  });
});

describe("avisos de Operflow (mensaje B)", () => {
  const SECRETO = "secreto-operflow-prueba";
  const LEAD = "20000000-0000-4000-a000-00000000000a";
  const enviar = async (cuerpo: object, firma?: string) => {
    const { POST } = await import("@/app/api/integraciones/operflow/route");
    const texto = JSON.stringify(cuerpo);
    const headers: Record<string, string> = {};
    if (firma !== undefined) headers["x-operflow-firma"] = firma || firmarOperflow(texto, SECRETO, Math.floor(Date.now() / 1000));
    return POST(new Request("http://local/api/integraciones/operflow", { method: "POST", body: texto, headers }));
  };
  beforeEach(() => vi.stubEnv("OPERFLOW_WEBHOOK_SECRET", SECRETO));

  it("sin secreto configurado: 503", async () => {
    vi.stubEnv("OPERFLOW_WEBHOOK_SECRET", "");
    expect((await enviar({ evento: "entregado" }, "")).status).toBe(503);
  });

  it("sin firma o con firma falsa: 401 y no toca la base", async () => {
    expect((await enviar({ evento: "entregado", id_externo: `lead_${LEAD}` })).status).toBe(401);
    expect((await enviar({ evento: "entregado", id_externo: `lead_${LEAD}` }, `t=${Math.floor(Date.now() / 1000)},v1=${"0".repeat(64)}`)).status).toBe(401);
    expect(llamadas.rpc).toHaveLength(0);
  });

  it("firmado y válido: lo registra la base", async () => {
    const r = await enviar(
      { evento: "propuesta_lista", id_externo: `lead_${LEAD}`, proyecto_id: "p-1", etapa: "propuesta", datos: { valor_final: 18000000, url_propuesta: "https://o.test/p" } },
      "",
    );
    expect(r.status).toBe(200);
    expect(llamadas.rpc[0]).toMatchObject({
      fn: "registrar_aviso_operflow",
      args: { p_lead: LEAD, p_evento: "propuesta_lista", p_datos: { valor_final: 18000000, url_propuesta: "https://o.test/p" } },
    });
    expect(llamadas.rpc[0].args.p_huella).toMatch(/^[0-9a-f]{64}$/);
  });

  it("evento, id o valor inválidos: 400 con los campos", async () => {
    const r = await enviar({ evento: "otro", id_externo: "lead_x", datos: { valor_final: -1 } }, "");
    expect(r.status).toBe(400);
    expect((await r.json()).campos).toEqual(["evento", "id_externo", "datos.valor_final"]);
  });

  it("v0.4: un evento firmado que la web no conoce responde 200, se anota y avisa a gerencia (sin tocar la base de avisos)", async () => {
    const correos = await import("@/lib/email-notifications");
    vi.mocked(correos.avisarGerenciaOperflow).mockClear();
    const r = await enviar({ evento: "garantia_abierta", id_externo: `lead_${LEAD}`, datos: {} }, "");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, conocido: false });
    expect(llamadas.rpc).toHaveLength(0);
    expect(llamadas.inserts.find((i) => i.tabla === "actividades")).toMatchObject({
      fila: { lead_id: LEAD, tipo: "operflow", detalle: "Operflow mandó un aviso que la web todavía no conoce: garantia_abierta" },
    });
    expect(correos.avisarGerenciaOperflow).toHaveBeenCalledWith({ alertas: ["evento_desconocido"], leadId: LEAD });
    // Un nombre de evento raro (mayúsculas, espacios, muy largo) sigue siendo 400.
    expect((await enviar({ evento: "Otro Evento", id_externo: `lead_${LEAD}` }, "")).status).toBe(400);
    expect((await enviar({ evento: "a".repeat(41), id_externo: `lead_${LEAD}` }, "")).status).toBe(400);
  });

  it("W8: los repetidos se reconocen por aviso_id aunque cambie otro dato", async () => {
    const base = { evento: "etapa_cambiada", id_externo: `lead_${LEAD}`, aviso_id: "av-123", etapa: "Contrato", estado: "en_curso" };
    await enviar({ ...base, fecha: "2026-11-30T10:00:00Z" }, "");
    await enviar({ ...base, fecha: "2026-11-30T10:05:00Z" }, "");
    await enviar({ ...base, aviso_id: "av-124" }, "");
    const [a, b, c] = llamadas.rpc.map((x) => x.args.p_huella);
    expect(a).toBe(b);
    expect(c).not.toBe(a);
  });

  it("W8: acepta los eventos nuevos y limpia los datos (sin enlaces http ni claves desconocidas)", async () => {
    for (const evento of ["valor_aceptado", "cancelado", "no_aprobado", "reactivado"]) {
      expect((await enviar({ evento, id_externo: `lead_${LEAD}`, datos: { pagado: 300000 } }, "")).status).toBe(200);
    }
    await enviar({
      evento: "propuesta_lista", id_externo: `lead_${LEAD}`,
      datos: { valor_final: 20000000, anticipo: 6700000, url_render: "http://inseguro.test/r", url_propuesta: "https://o.test/p", otra: "x", vence_en: "2026-12-15T00:00:00-05:00" },
    }, "");
    expect(llamadas.rpc.at(-1)!.args.p_datos).toEqual({
      valor_final: 20000000, anticipo: 6700000, url_propuesta: "https://o.test/p", vence_en: "2026-12-15T05:00:00.000Z",
    });
    const malo = await enviar({ evento: "valor_aceptado", id_externo: `lead_${LEAD}`, datos: { saldo: 1.5 } }, "");
    expect((await malo.json()).campos).toEqual(["datos.saldo"]);
  });

  it("W8: con la respuesta de la base, avisa a gerencia, al cliente y cierra los cobros", async () => {
    const correos = await import("@/lib/email-notifications");
    respuestaRpc = { data: { ok: true, alertas: ["devolucion_pendiente"], cliente: null, cerrar_cobros: true }, error: null };
    await enviar({ evento: "cancelado", id_externo: `lead_${LEAD}` }, "");
    expect(correos.avisarGerenciaOperflow).toHaveBeenCalledWith({ alertas: ["devolucion_pendiente"], leadId: LEAD });
    expect(vencerCobrosAbiertos).toHaveBeenCalledWith(LEAD, { soloLead: true });

    respuestaRpc = { data: { ok: true, alertas: [], cliente: "propuesta", cerrar_cobros: false }, error: null };
    await enviar({ evento: "propuesta_lista", id_externo: `lead_${LEAD}`, datos: { valor_final: 1 } }, "");
    expect(correos.avisarClienteOperflow).toHaveBeenCalledWith({ tipo: "propuesta", leadId: LEAD });
    expect(llamadas.inserts.at(-1)).toMatchObject({ tabla: "actividades", fila: { detalle: "Se le envió al cliente por correo: la propuesta" } });

    // Con los cobros en pausa (producción sin el interruptor) no se anuncia el saldo.
    vi.mocked(correos.avisarClienteOperflow).mockClear();
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("COBROS_LEADS_ACTIVOS", "");
    respuestaRpc = { data: { ok: true, alertas: [], cliente: "saldo_listo" }, error: null };
    await enviar({ evento: "valor_aceptado", id_externo: `lead_${LEAD}` }, "");
    expect(correos.avisarClienteOperflow).not.toHaveBeenCalled();
    respuestaRpc = { data: { ok: true }, error: null };
  });
});

describe("refuerzo: dinero real solo en producción, y la vista previa solo para gerencia", () => {
  beforeEach(() => {
    vi.stubEnv("COBROS_LEADS_ACTIVOS", "true");
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "TEST-123"); // en la vista previa solo se cobra con credencial de prueba
  });

  it("en producción un pago de PRUEBA no toca la base y se avisa", async () => {
    pagoMP = { ok: true, payment: { id: 900, status: "approved", external_reference: "ord_abc123", transaction_amount: 300000, currency_id: "COP", live_mode: false } };
    const { POST } = await import("@/app/api/payments/mercadopago/webhook/route");
    expect((await POST(aviso({ type: "payment", data: { id: "900" } }))).status).toBe(200);
    expect(llamadas.rpc).toHaveLength(0);
    const { avisarPagoParaRevisar } = await import("@/lib/email-notifications");
    expect(avisarPagoParaRevisar).toHaveBeenCalledWith(expect.objectContaining({ alerta: "prueba_en_produccion", mpPagoId: 900 }));
  });

  it("un pago real marca en la base si fue de prueba o no", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    pagoMP = { ok: true, payment: { id: 901, status: "approved", external_reference: "ord_abc123", transaction_amount: 300000, currency_id: "COP", live_mode: false } };
    const { POST } = await import("@/app/api/payments/mercadopago/webhook/route");
    await POST(aviso({ type: "payment", data: { id: "901" } }));
    expect(llamadas.rpc[0].args).toMatchObject({ p_modo_prueba: true });
  });

  it("un pago aprobado sin orden nuestra avisa a gerencia", async () => {
    pagoMP = { ok: true, payment: { id: 902, status: "approved", external_reference: "algo-raro", transaction_amount: 5000, currency_id: "COP", live_mode: true } };
    const { POST } = await import("@/app/api/payments/mercadopago/webhook/route");
    await POST(aviso({ type: "payment", data: { id: "902" } }));
    const { avisarPagoParaRevisar } = await import("@/lib/email-notifications");
    expect(avisarPagoParaRevisar).toHaveBeenCalledWith(expect.objectContaining({ alerta: "sin_orden", mpPagoId: 902 }));
  });

  it("fuera de producción, sin sesión de gerencia no se inicia ningún cobro", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const tienda = await import("@/app/api/payments/mercadopago/preference/route");
    const p = (products as { id: string }[])[0];
    const r1 = await tienda.POST(new Request("http://local/x", { method: "POST", body: JSON.stringify({ producto: p.id }) }));
    expect(r1.status).toBe(403);
    const lead = await import("@/app/api/pagos/lead/route");
    const r2 = await lead.POST(new Request("http://local/x", { method: "POST", body: JSON.stringify({ token: "a".repeat(64) }) }));
    expect(r2.status).toBe(403);
    expect(crearPreferencia).not.toHaveBeenCalled();
  });
});

describe("W7 · cobros a leads en pausa (nada de dinero real)", () => {
  it("el interruptor: producción solo cobra con COBROS_LEADS_ACTIVOS=true", async () => {
    const { cobrosLeadsActivos } = await import("@/lib/pagos/procesar");
    vi.stubEnv("COBROS_LEADS_ACTIVOS", "");
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "TEST-123");
    expect(cobrosLeadsActivos()).toBe(false); // producción nunca se fía de una credencial de prueba
    vi.stubEnv("COBROS_LEADS_ACTIVOS", "true");
    expect(cobrosLeadsActivos()).toBe(true);
  });

  it("fuera de producción solo cobra con credencial de PRUEBA, aunque el interruptor esté encendido", async () => {
    const { cobrosLeadsActivos } = await import("@/lib/pagos/procesar");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("COBROS_LEADS_ACTIVOS", "");
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "APP_USR-real");
    expect(cobrosLeadsActivos()).toBe(false);
    vi.stubEnv("COBROS_LEADS_ACTIVOS", "true");
    expect(cobrosLeadsActivos()).toBe(false); // credencial real en Preview: nunca cobra
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "TEST-123");
    expect(cobrosLeadsActivos()).toBe(true);
  });

  it("en pausa, el enlace del lead responde 503 y no crea ningún cobro", async () => {
    vi.stubEnv("COBROS_LEADS_ACTIVOS", "");
    const { POST } = await import("@/app/api/pagos/lead/route");
    const r = await POST(new Request("http://local/x", { method: "POST", body: JSON.stringify({ token: "a".repeat(64) }) }));
    expect(r.status).toBe(503);
    expect(((await r.json()) as { error: string }).error).toContain("pausa");
    expect(crearPreferencia).not.toHaveBeenCalled();
  });

  it("si Operflow falla después de un pago, el correo del pago sale igual", async () => {
    enviarPendientes.mockRejectedValueOnce(new Error("caído"));
    pagoMP = { ok: true, payment: { id: 556, status: "approved", external_reference: "ord_abc123", transaction_amount: 300000, currency_id: "COP" } };
    respuestaRpc = { data: { ok: true, nuevo_aprobado: true, tipo: "diseno", lead_id: "lead-1" }, error: null };
    const { avisarPagoLead } = await import("@/lib/email-notifications");
    vi.mocked(avisarPagoLead).mockClear();
    const { POST } = await import("@/app/api/payments/mercadopago/webhook/route");
    expect((await POST(aviso({ type: "payment", data: { id: "556" } }))).status).toBe(200);
    await new Promise((r) => setTimeout(r, 0)); // el trabajo de after() termina después de responder
    expect(avisarPagoLead).toHaveBeenCalledWith({ leadId: "lead-1", tipo: "diseno", monto: 300000 });
  });
});

describe("Doble cobro: al aprobarse un pago se vence su página de pago", () => {
  it("pago aprobado → se vence la preferencia de esa orden en Mercado Pago", async () => {
    const { procesarPagoMP } = await import("@/lib/pagos/procesar");
    vencerPreferencia.mockClear();
    ordenGuardada.preferencia = "pref-9";
    pagoMP = { ok: true, payment: { id: 777, status: "approved", external_reference: "ord_abc_0123456789abcdef", transaction_amount: 1000, currency_id: "COP", live_mode: true } };
    respuestaRpc = { data: { ok: true }, error: null };
    await procesarPagoMP("777");
    expect(vencerPreferencia).toHaveBeenCalledWith("pref-9", "ord_abc_0123456789abcdef");
    ordenGuardada.preferencia = null;
  });

  it("pago pendiente o rechazado → la página sigue abierta para reintentar", async () => {
    const { procesarPagoMP } = await import("@/lib/pagos/procesar");
    vencerPreferencia.mockClear();
    ordenGuardada.preferencia = "pref-9";
    pagoMP = { ok: true, payment: { id: 778, status: "rejected", external_reference: "ord_abc_0123456789abcdef", transaction_amount: 1000, currency_id: "COP", live_mode: true } };
    await procesarPagoMP("778");
    expect(vencerPreferencia).not.toHaveBeenCalled();
    ordenGuardada.preferencia = null;
  });
});
