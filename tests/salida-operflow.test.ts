/**
 * W5 · Bandeja de salida a Operflow con una base en memoria: dos procesos a la vez no envían el mismo
 * mensaje, un mensaje cancelado durante el envío no se pisa (y si el proyecto alcanzó a crearse, sale el
 * "borrar"), y sin conexión todo queda pendiente.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Fila = Record<string, unknown>;
const tablas: Record<string, Fila[]> = {};
let siguienteId = 100;

/** Base mínima en memoria con lo que usa lib/integracion/salida.ts (filtros eq, lte, in; select, update, insert). */
function consulta(tabla: string) {
  const filtros: ((f: Fila) => boolean)[] = [];
  let cambios: Fila | null = null;
  let nueva: Fila | null = null;
  let limite = Infinity;
  const q = {
    select: () => q,
    order: () => q,
    returns: () => q,
    limit: (n: number) => ((limite = n), q),
    eq: (c: string, v: unknown) =>
      (filtros.push((f) => (c.includes(".") ? (f[c.split(".")[0]] as Fila | undefined)?.[c.split(".")[1]] : f[c]) === v), q),
    lte: (c: string, v: string) => (filtros.push((f) => String(f[c]) <= v), q),
    in: (c: string, v: unknown[]) => (filtros.push((f) => v.includes(f[c])), q),
    neq: (c: string, v: unknown) => (filtros.push((f) => f[c] !== v), q),
    update: (c: Fila) => ((cambios = c), q),
    insert: (f: Fila) => ((nueva = f), q),
    maybeSingle: async () => ({ data: correr().data?.[0] ?? null, error: null }),
    then: (ok: (v: unknown) => unknown) => ok(correr()),
  };
  function correr() {
    const filas = (tablas[tabla] ??= []);
    if (nueva) {
      const f = nueva as unknown as Fila;
      if (tabla === "mensajes_operflow" && filas.some((x) => x.lead_id === f.lead_id && x.mensaje === f.mensaje && f.mensaje !== "C")) {
        return { data: null, error: { code: "23505" } };
      }
      filas.push({ id: siguienteId++, estado: "pendiente", intentos: 0, proximo_intento_at: "2000-01-01", leads: { es_prueba: true }, ...f });
      return { data: null, error: null };
    }
    const elegidas = filas.filter((f) => filtros.every((p) => p(f))).slice(0, limite);
    if (cambios) for (const f of elegidas) Object.assign(f, cambios);
    return { data: elegidas.map((f) => ({ ...f })), error: null };
  }
  return q;
}

vi.mock("@/lib/supabase/servidor", () => ({
  clienteSistema: () => ({
    from: consulta,
    storage: { from: () => ({ createSignedUrls: async (_r: string[], seg: number) => ((vidaFotos.seg = seg), { data: [{ signedUrl: "https://x.supabase.co/f" }], error: null }) }) },
  }),
}));
vi.mock("@/lib/integracion/operflow", () => ({ registrarEvento: async () => undefined }));
const avisarGerenciaOperflow = vi.hoisted(() => vi.fn(async (_a: { alertas: string[]; leadId: string }) => undefined));
vi.mock("@/lib/email-notifications", () => ({ avisarGerenciaOperflow }));

const LEAD = "20000000-0000-4000-a000-00000000000a";
let llamadas: string[] = [];
let cuerpos: Record<string, unknown>[] = [];
const vidaFotos = { seg: 0 };
let responder: (() => Response) | null = null;
let alResponder: (() => void) | null = null;

beforeEach(() => {
  for (const k of Object.keys(tablas)) delete tablas[k];
  tablas.leads = [{ id: LEAD, producto: "cocina", ciudad: "Barranquilla", rango_min: 1, rango_max: 2, configuracion: {}, asesor_id: null, clientes: null, archivos: [] }];
  tablas.pagos = [];
  tablas.actividades = [];
  tablas.mensajes_operflow = [{ id: 1, lead_id: LEAD, mensaje: "A", pago_id: null, estado: "pendiente", intentos: 0, proximo_intento_at: "2000-01-01", leads: { es_prueba: true } }];
  llamadas = [];
  cuerpos = [];
  avisarGerenciaOperflow.mockClear();
  alResponder = null;
  responder = null;
  vi.stubEnv("OPERFLOW_URL", "https://operflow.test");
  vi.stubEnv("OPERFLOW_API_KEY", "clave");
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    llamadas.push(url);
    cuerpos.push(init?.body ? JSON.parse(String(init.body)) : {});
    await new Promise((r) => setTimeout(r, 5));
    alResponder?.();
    return responder?.() ?? new Response(JSON.stringify({ proyecto_id: "p-1" }), { status: 201 });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("bandeja de salida a Operflow", () => {
  it("dos procesos a la vez envían el mensaje una sola vez", async () => {
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await Promise.all([enviarPendientes({ leadId: LEAD, forzar: true }), enviarPendientes({ leadId: LEAD, forzar: true }), enviarPendientes()]);
    expect(llamadas).toEqual(["https://operflow.test/api/v1/proyectos"]);
    expect(tablas.mensajes_operflow[0]).toMatchObject({ estado: "enviado", intentos: 1 });
    expect(tablas.leads[0].operflow_proyecto_id).toBe("p-1");
  });

  it("si se cancela mientras se envía, no se pisa y se pide borrar el proyecto que alcanzó a crearse", async () => {
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    alResponder = () => Object.assign(tablas.mensajes_operflow[0], { estado: "cancelado" });
    await enviarPendientes({ leadId: LEAD });
    expect(tablas.mensajes_operflow[0].estado).toBe("cancelado");
    expect(tablas.mensajes_operflow.find((m) => m.mensaje === "E")).toMatchObject({ estado: "pendiente" });
  });

  it("sin OPERFLOW_URL no llama a nadie y deja el mensaje pendiente con el motivo", async () => {
    vi.stubEnv("OPERFLOW_URL", "");
    const { enviarPendientes, SIN_CONEXION } = await import("@/lib/integracion/salida");
    const r = await enviarPendientes({ leadId: LEAD });
    expect(r.conectado).toBe(false);
    expect(llamadas).toHaveLength(0);
    expect(tablas.mensajes_operflow[0]).toMatchObject({ estado: "pendiente", ultimo_error: SIN_CONEXION });
  });

  it("un pago (C) no sale antes de que el proyecto (A) exista en Operflow", async () => {
    tablas.mensajes_operflow = [{ id: 2, lead_id: LEAD, mensaje: "C", pago_id: 9, estado: "pendiente", intentos: 0, proximo_intento_at: "2000-01-01", leads: { es_prueba: true } }];
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ leadId: LEAD });
    expect(llamadas).toHaveLength(0);
  });
});

describe("el borrado (E) sí sale aunque el A no haya quedado 'enviado'", () => {
  it("A cancelado durante el envío → E creado y luego ENVIADO", async () => {
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    alResponder = () => Object.assign(tablas.mensajes_operflow[0], { estado: "cancelado" });
    await enviarPendientes({ leadId: LEAD });
    alResponder = null;
    await enviarPendientes({ leadId: LEAD });
    expect(llamadas).toContain(`https://operflow.test/api/v1/proyectos/${encodeURIComponent(`lead_${LEAD}`)}/eliminar`);
    expect(tablas.mensajes_operflow.find((m) => m.mensaje === "E")).toMatchObject({ estado: "enviado" });
  });

  it("A fallido que alguna vez tuvo respuesta → el E se envía; un C no", async () => {
    tablas.mensajes_operflow = [
      { id: 1, lead_id: LEAD, mensaje: "A", pago_id: null, estado: "cancelado", intentos: 0, respuesta_http: 0, proximo_intento_at: "2000-01-01", leads: { es_prueba: true } },
      { id: 2, lead_id: LEAD, mensaje: "C", pago_id: 9, estado: "pendiente", intentos: 0, respuesta_http: null, proximo_intento_at: "2000-01-01", leads: { es_prueba: true } },
      { id: 3, lead_id: LEAD, mensaje: "E", pago_id: null, estado: "pendiente", intentos: 0, respuesta_http: null, proximo_intento_at: "2000-01-01", leads: { es_prueba: true } },
    ];
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ leadId: LEAD });
    expect(llamadas).toEqual([`https://operflow.test/api/v1/proyectos/${encodeURIComponent(`lead_${LEAD}`)}/eliminar`]);
  });
});

describe("tercer refuerzo de la bandeja", () => {
  it("si el E ya había salido y luego el A creó el proyecto, el E vuelve a quedar pendiente", async () => {
    tablas.mensajes_operflow.push({ id: 5, lead_id: LEAD, mensaje: "E", pago_id: null, estado: "enviado", intentos: 1, proximo_intento_at: "2000-01-01", leads: { es_prueba: true } });
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    alResponder = () => Object.assign(tablas.mensajes_operflow[0], { estado: "cancelado" });
    await enviarPendientes({ leadId: LEAD, limite: 1 });
    expect(tablas.mensajes_operflow.find((m) => m.mensaje === "E")).toMatchObject({ estado: "pendiente" });
  });

  it("en producción no se envían mensajes de leads de prueba", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ leadId: LEAD });
    expect(llamadas).toHaveLength(0);
    expect(tablas.mensajes_operflow[0].estado).toBe("pendiente");
  });
});

describe("W8 · contrato O7 en la bandeja", () => {
  const E = (estado = "pendiente") => ({ id: 3, lead_id: LEAD, mensaje: "E", pago_id: null, estado, intentos: 0, respuesta_http: null, proximo_intento_at: "2000-01-01", leads: { es_prueba: true } });

  it("las fotos van con enlaces de al menos 7 días", async () => {
    tablas.leads[0].archivos = [{ ruta: `${LEAD}/foto.jpg` }];
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ leadId: LEAD });
    expect(vidaFotos.seg).toBeGreaterThanOrEqual(7 * 24 * 3600);
  });

  it("410 = el proyecto ya no existe en Operflow: se cancela sin reintentos y queda en el historial", async () => {
    responder = () => new Response(JSON.stringify({ error: "eliminado" }), { status: 410 });
    const { enviarPendientes, YA_NO_EXISTE } = await import("@/lib/integracion/salida");
    await enviarPendientes({ leadId: LEAD });
    expect(tablas.mensajes_operflow[0]).toMatchObject({ estado: "cancelado", ultimo_error: YA_NO_EXISTE, respuesta_http: 410 });
    expect(tablas.actividades.at(-1)).toMatchObject({ detalle: YA_NO_EXISTE });
    // v0.4: también se avisa a gerencia por correo.
    expect(avisarGerenciaOperflow).toHaveBeenCalledWith({ alertas: ["ya_no_existe"], leadId: LEAD });
    // El botón "Reenviar" no lo revive (solo reintenta los fallidos).
    await enviarPendientes({ leadId: LEAD, forzar: true });
    expect(llamadas).toHaveLength(1);
  });

  it("409 y 413 fallan de una vez; 429 y 5xx se reintentan", async () => {
    const { decidir } = await import("@/lib/integracion/salida");
    expect(decidir(409, 0).estado).toBe("fallido");
    expect(decidir(413, 0).estado).toBe("fallido");
    expect(decidir(429, 0).estado).toBe("pendiente");
    expect(decidir(503, 0).estado).toBe("pendiente");
  });

  it("E: guarda el enlace al render que devuelve Operflow al archivar", async () => {
    tablas.mensajes_operflow = [{ ...tablas.mensajes_operflow[0], estado: "enviado" }, E()];
    responder = () => new Response(JSON.stringify({ proyecto_id: "p-1", archivado: true, url_render: "https://operflow.test/r/1" }), { status: 200 });
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ leadId: LEAD });
    expect(tablas.leads[0].operflow_url_render).toBe("https://operflow.test/r/1");
    expect(String(tablas.actividades.at(-1)?.detalle)).toMatch(/archivó el proyecto en la biblioteca; ya está el enlace al render/);
  });

  it("E: si Operflow no lo archiva (ya terminado) se anota y no se guarda un render inseguro", async () => {
    tablas.mensajes_operflow = [{ ...tablas.mensajes_operflow[0], estado: "enviado" }, E()];
    responder = () => new Response(JSON.stringify({ archivado: false, url_render: "http://inseguro.test/r" }), { status: 200 });
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ leadId: LEAD });
    expect(tablas.leads[0].operflow_url_render).toBeUndefined();
    expect(String(tablas.actividades.at(-1)?.detalle)).toMatch(/no archivó/);
  });

  const F = () => ({
    id: 4, lead_id: LEAD, mensaje: "F", pago_id: null, estado: "pendiente", intentos: 0, proximo_intento_at: "2000-01-01", leads: { es_prueba: true },
    cuerpo: { tipo: "final", valor: 21000000, moneda: "COP", motivo: "Descuento", fecha: "2026-12-01T15:00:00Z" },
  });

  it("F (valor corregido, contrato v0.2) sale a /valor con su referencia única", async () => {
    const { MENSAJE_F_ACTIVO, enviarPendientes } = await import("@/lib/integracion/salida");
    expect(MENSAJE_F_ACTIVO).toBe(true);
    tablas.mensajes_operflow = [{ ...tablas.mensajes_operflow[0], estado: "enviado" }, F()];
    responder = () => new Response(JSON.stringify({ valor_id: "v-1", proyecto_id: "p-1" }), { status: 201 });
    const r = await enviarPendientes({ leadId: LEAD, forzar: true });
    expect(llamadas).toEqual([`https://operflow.test/api/v1/proyectos/lead_${LEAD}/valor`]);
    expect(r.enviados).toBe(1);
    expect(tablas.mensajes_operflow[1]).toMatchObject({ estado: "enviado", ultimo_error: null });
    expect(String(tablas.actividades.at(-1)?.detalle)).toMatch(/valor corregido a mano/);
  });

  it("F: un 409 queda fallido con el motivo que da Operflow", async () => {
    tablas.mensajes_operflow = [{ ...tablas.mensajes_operflow[0], estado: "enviado" }, F()];
    responder = () =>
      new Response(JSON.stringify({ error: "Conflicto", errores: [{ campo: "proyecto", mensaje: "Operflow aún no tiene una propuesta de este proyecto" }] }), { status: 409 });
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ leadId: LEAD, forzar: true });
    expect(tablas.mensajes_operflow[1]).toMatchObject({ estado: "fallido", respuesta_http: 409 });
    expect(String(tablas.mensajes_operflow[1].ultimo_error)).toMatch(/no aplicó el valor corregido \(409\): Operflow aún no tiene una propuesta/);
  });

  const G = () => ({ id: 6, lead_id: LEAD, mensaje: "G", pago_id: null, estado: "pendiente", intentos: 0, proximo_intento_at: "2000-01-01", leads: { es_prueba: true } });

  it("G (contrato v0.3) sale a /asesor con el correo del asesor vigente", async () => {
    tablas.leads[0].asesor_id = "p1";
    tablas.perfiles = [{ id: "p1", email: "asesor@hechomadera.com" }];
    tablas.mensajes_operflow = [{ ...tablas.mensajes_operflow[0], estado: "enviado" }, G()];
    let cuerpo = "";
    vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
      llamadas.push(url);
      cuerpo = init.body;
      return new Response(JSON.stringify({ proyecto_id: "p-1", asesor_asignado: true }), { status: 200 });
    });
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ leadId: LEAD });
    expect(llamadas).toEqual([`https://operflow.test/api/v1/proyectos/lead_${LEAD}/asesor`]);
    expect(JSON.parse(cuerpo)).toEqual({ asesor_email: "asesor@hechomadera.com" });
    expect(tablas.mensajes_operflow[1]).toMatchObject({ estado: "enviado" });
    expect(String(tablas.actividades.at(-1)?.detalle)).toMatch(/cambio de asesor/);
  });

  it("G sin asesor manda asesor_email null", async () => {
    tablas.mensajes_operflow = [{ ...tablas.mensajes_operflow[0], estado: "enviado" }, G()];
    let cuerpo = "";
    vi.stubGlobal("fetch", async (_u: string, init: { body: string }) => ((cuerpo = init.body), new Response("{}", { status: 200 })));
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ leadId: LEAD });
    expect(JSON.parse(cuerpo)).toEqual({ asesor_email: null });
  });

  it("G espera a que el proyecto (A) exista en Operflow", async () => {
    tablas.mensajes_operflow = [{ ...tablas.mensajes_operflow[0], estado: "pendiente", proximo_intento_at: "2999-01-01" }, G()];
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ leadId: LEAD });
    expect(llamadas).toHaveLength(0);
  });

  it("G: 404 se reintenta, 409 falla con el motivo, 410 cancela, 400 falla", async () => {
    const { decidir } = await import("@/lib/integracion/salida");
    expect(decidir(404, 0, "G").estado).toBe("pendiente");
    expect(decidir(409, 0, "G", "no es asesor").error).toMatch(/no está en el equipo de Operflow.*no es asesor/);
    expect(decidir(409, 0, "G").estado).toBe("fallido");
    expect(decidir(410, 0, "G").estado).toBe("cancelado");
    expect(decidir(400, 0, "G").estado).toBe("fallido");
    expect(decidir(429, 0, "G").estado).toBe("pendiente");
    expect(decidir(503, 0, "G").estado).toBe("pendiente");
  });

  it("decidir: el 409 de un pago (C) sigue explicando la referencia repetida", async () => {
    const { decidir, motivoOperflow } = await import("@/lib/integracion/salida");
    expect(decidir(409, 0, "C").error).toMatch(/referencia de pago/);
    expect(decidir(409, 0, "F", null).error).toMatch(/revisar en Operflow/);
    expect(motivoOperflow({ errores: [{ mensaje: " a\n b " }] })).toBe("a b");
    expect(motivoOperflow({})).toBeNull();
  });
});

describe("W8 · arreglos del validador en la bandeja", () => {
  const LEAD2 = "20000000-0000-4000-a000-00000000000b";
  const fila = (id: number, lead: string, mensaje: string, estado = "pendiente", extra: Fila = {}) => ({
    id, lead_id: lead, mensaje, pago_id: mensaje === "C" ? id : null, estado, intentos: 0, respuesta_http: null, proximo_intento_at: "2000-01-01", leads: { es_prueba: true }, ...extra,
  });

  it("los C que esperan un A fallido no tapan la bandeja: el A de otro lead sale en la siguiente corrida", async () => {
    tablas.leads.push({ ...tablas.leads[0], id: LEAD2 });
    tablas.pagos = [];
    tablas.mensajes_operflow = [
      fila(1, LEAD, "A", "fallido", { respuesta_http: 500 }),
      fila(2, LEAD, "C"), fila(3, LEAD, "C"), fila(4, LEAD, "C"),
      fila(5, LEAD2, "A"),
    ];
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ limite: 3 });
    expect(llamadas).toHaveLength(0);
    await enviarPendientes({ limite: 3 });
    expect(llamadas).toEqual(["https://operflow.test/api/v1/proyectos"]);
    expect(tablas.mensajes_operflow.find((m) => m.id === 5)).toMatchObject({ estado: "enviado" });
  });

  it("un C cuyo A quedó cancelado se cancela y no vuelve a la fila", async () => {
    tablas.mensajes_operflow = [fila(1, LEAD, "A", "cancelado"), fila(2, LEAD, "C")];
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes();
    expect(tablas.mensajes_operflow[1].estado).toBe("cancelado");
  });

  it("410 cancela también lo demás pendiente de ese lead", async () => {
    tablas.mensajes_operflow = [fila(1, LEAD, "A", "enviado"), fila(2, LEAD, "C"), fila(3, LEAD, "C", "fallido")];
    tablas.pagos = [{ id: 2, tipo: "anticipo", monto: 1, mp_pago_id: 7, orden_id: "o", pagado_at: "2026-11-30T00:00:00Z" }];
    responder = () => new Response("{}", { status: 410 });
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes({ limite: 1 });
    expect(tablas.mensajes_operflow.map((m) => m.estado)).toEqual(["enviado", "cancelado", "cancelado"]);
  });

  it("E: guarda también el vencimiento del render (90 días)", async () => {
    tablas.mensajes_operflow = [fila(1, LEAD, "A", "enviado"), fila(3, LEAD, "E")];
    responder = () => new Response(JSON.stringify({ archivado: true, url_render: "https://operflow.test/r/2" }), { status: 200 });
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes();
    const dias = (Date.parse(String(tablas.leads[0].operflow_render_vence_en)) - Date.now()) / 86_400_000;
    expect(Math.round(dias)).toBe(90);
  });
});

describe("contrato v0.4 · fechas con zona horaria", () => {
  const fila = (id: number, lead: string, mensaje: string, estado = "pendiente") => ({
    id, lead_id: lead, mensaje, pago_id: mensaje === "C" ? 2 : null, estado, intentos: 0, respuesta_http: null, proximo_intento_at: "2000-01-01", leads: { es_prueba: true },
  });

  it("el C manda la fecha del pago en ISO con zona (Z), aunque la base la dé con +00:00", async () => {
    tablas.mensajes_operflow = [fila(1, LEAD, "A", "enviado"), fila(2, LEAD, "C")];
    tablas.pagos = [{ id: 2, tipo: "anticipo", monto: 5, mp_pago_id: 7, orden_id: "o", pagado_at: "2026-12-10 15:30:00+00" }];
    const { enviarPendientes } = await import("@/lib/integracion/salida");
    await enviarPendientes();
    expect(cuerpos[0]).toMatchObject({ tipo: "anticipo", referencia: "mp_7", fecha: "2026-12-10T15:30:00.000Z" });
  });

  it("fechaConZona: siempre termina en Z; si la fecha no se entiende, usa la de ahora", async () => {
    const { fechaConZona } = await import("@/lib/integracion/salida");
    expect(fechaConZona("2026-12-10T10:30:00-05:00")).toBe("2026-12-10T15:30:00.000Z");
    expect(fechaConZona("no es fecha")).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(fechaConZona(null)).toMatch(/Z$/);
  });
});
