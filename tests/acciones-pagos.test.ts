/** W5 · Acciones de pagos y borrado del CRM: revisan rol, que la persona vea el lead y el orden de los pasos. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const LEAD = "20000000-0000-4000-a000-00000000000a";
const UID = "00000000-0000-4000-a000-00000000000a";

const e = vi.hoisted(() => ({
  rol: "gerencia" as string | null,
  visible: true,
  lead: { pago_estado: "diseno", estado: "propuesta_enviada" },
  rpc: [] as { fn: string; args: Record<string, unknown> }[],
  respuesta: { ok: true } as Record<string, unknown>,
  fotosOk: true,
  fotosLlamadas: 0,
  cobro: { ok: true, tipo: "anticipo", monto: 6_700_000 } as Record<string, unknown>,
  esPrueba: false,
  tieneDireccion: true,
  clienteActualizado: [] as unknown[],
  correos: 0,
  correoOk: true,
  permitido: true,
  dentro: true,
  actividades: [] as unknown[],
  alertasGerencia: [] as unknown[],
}));

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/sesion", () => ({ rolActual: async () => e.rol }));
vi.mock("@/lib/precios/fechas", () => ({ hoyEnColombia: () => "2026-11-19" }));
vi.mock("@/lib/email-notifications", () => ({ avisarPagoLead: async () => undefined, avisarClienteOperflow: async () => (e.correos++, e.correoOk), avisarGerenciaOperflow: async (x: unknown) => (e.alertasGerencia.push(x), undefined) }));
vi.mock("@/lib/pagos/preferencia", () => ({ vencerCobrosAbiertos: async () => undefined }));
vi.mock("@/lib/integracion/avisos-cliente", () => ({ avisoPermitido: async () => e.permitido }));
vi.mock("@/lib/limite", () => ({ dentroDelLimite: async () => e.dentro }));
vi.mock("@/lib/borrado", () => ({ borrarFotosDelCliente: async () => (e.fotosLlamadas++, e.fotosOk) }));
vi.mock("@/lib/integracion/salida", () => ({ enviarPendientes: async () => ({ enviados: 0, pendientes: 0, fallidos: 0, conectado: false }) }));
vi.mock("@/lib/pagos/lead", () => ({ leerCobroLead: async () => ({ leadId: LEAD, producto: "cocina", ciudad: "Barranquilla", cobro: e.cobro, esPrueba: e.esPrueba, tieneDireccion: e.tieneDireccion }) }));
vi.mock("@/lib/supabase/servidor", () => ({
  clienteUsuario: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: UID } } }) },
    from: () => {
      let columnas = "";
      const q = {
        select: (c: string) => ((columnas = c), q),
        eq: () => q,
        is: () => q,
        update: (c: unknown) => ((columnas = "update"), e.clienteActualizado.push(c), q),
        then: (r: (v: unknown) => unknown) => r({ data: e.visible ? [{ id: "cli-1" }] : [], error: null }),
        maybeSingle: async () => ({ data: e.visible ? (columnas === "id" ? { id: LEAD } : e.lead) : null }),
      };
      return q;
    },
  }),
  clienteSistema: () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => (e.rpc.push({ fn, args }), { data: e.respuesta, error: null }),
    from: () => ({ insert: async (f: unknown) => (e.actividades.push(f), { error: null }) }),
  }),
}));

import { borrarCliente, enviarAvisoCliente, habilitarSaldo, marcarPagoManual, noAprobo, ponerDireccion, ponerValorFinal, reenviarOperflow, resolverPago } from "@/app/admin/leads/acciones";

beforeEach(() => {
  e.rol = "gerencia";
  e.visible = true;
  e.lead = { pago_estado: "diseno", estado: "propuesta_enviada" };
  e.rpc.length = 0;
  e.respuesta = { ok: true, nuevo_aprobado: true };
  e.fotosOk = true;
  e.fotosLlamadas = 0;
  e.cobro = { ok: true, tipo: "anticipo", monto: 6_700_000 };
  e.esPrueba = false;
  e.tieneDireccion = true;
  e.clienteActualizado.length = 0;
  e.correos = 0;
  e.correoOk = true;
  e.permitido = true;
  e.dentro = true;
  e.actividades.length = 0;
  e.alertasGerencia.length = 0;
  vi.stubEnv("COBROS_LEADS_ACTIVOS", "true");
  vi.stubEnv("VERCEL_ENV", "production");
});

describe("pago a mano y valor final: solo gerencia", () => {
  it("un asesor no registra pagos, no pone valor final, no borra clientes ni reenvía", async () => {
    e.rol = "asesor";
    expect(await marcarPagoManual(LEAD, "transferencia", 6_700_000)).toMatchObject({ ok: false });
    expect(await ponerValorFinal(LEAD, 20_000_000, false, "acordado")).toMatchObject({ ok: false });
    expect(await borrarCliente(LEAD, "BORRAR")).toMatchObject({ ok: false });
    expect(await reenviarOperflow(LEAD)).toMatchObject({ ok: false });
    expect(e.rpc).toHaveLength(0);
    expect(e.fotosLlamadas).toBe(0);
  });

  it("el pago a mano usa el tipo y el valor que calcula el servidor, a nombre de quien lo hace", async () => {
    expect(await marcarPagoManual(LEAD, "  Transferencia Bancolombia  ", 6_700_000)).toEqual({ ok: true });
    expect(e.rpc[0]).toMatchObject({
      fn: "registrar_pago_manual",
      args: { p_lead: LEAD, p_tipo: "anticipo", p_monto: 6_700_000, p_autor: UID, p_nota: "Transferencia Bancolombia" },
    });
    expect(String(e.rpc[0].args.p_orden_id)).toMatch(/^ord_[a-z0-9]+_[0-9a-f]{16}$/);
  });

  it("sin pago pendiente o sin nota, no registra nada", async () => {
    e.cobro = { ok: false, motivo: "espera_propuesta" };
    expect(await marcarPagoManual(LEAD, "transferencia", 6_700_000)).toMatchObject({ ok: false });
    e.cobro = { ok: true, tipo: "diseno", monto: 300000 };
    expect(await marcarPagoManual(LEAD, "  ", 300000)).toMatchObject({ ok: false });
    expect(e.rpc).toHaveLength(0);
  });

  it("valor final: solo números enteros razonables (sin tope de prueba, mínimo 100.000)", async () => {
    vi.stubEnv("COBRO_TOPE_COP", "sin_tope");
    for (const v of [0, 99_999, 1.5, Number.NaN]) expect(await ponerValorFinal(LEAD, v, false, "acordado")).toMatchObject({ ok: false });
    expect(e.rpc).toHaveLength(0);
    vi.unstubAllEnvs();
    // Con el tope de prueba ($1.000 por cobro) se permiten valores pequeños, pero no 0 ni decimales.
    for (const v of [0, 1.5, Number.NaN]) expect(await ponerValorFinal(LEAD, v, false, "acordado")).toMatchObject({ ok: false });
    expect(e.rpc).toHaveLength(0);
    expect(await ponerValorFinal(LEAD, 18_500_000, true, "  medidas finales  ")).toEqual({ ok: true });
    expect(e.rpc[0]).toMatchObject({ fn: "poner_valor_final", args: { p_valor: 18_500_000, p_medido: true, p_autor: UID, p_motivo: "medidas finales" } });
  });

  it("si la base dice que no aplica, se muestra un mensaje simple", async () => {
    e.respuesta = { ok: false, motivo: "estado" };
    expect(await ponerValorFinal(LEAD, 18_500_000, false, "acordado")).toEqual({ ok: false, error: "Ese cambio no aplica al estado actual del lead." });
  });
});

describe("no aprobó", () => {
  it("W8: el asesor del lead puede; NO se borran fotos ni datos, solo se marca en la base", async () => {
    e.rol = "asesor";
    expect(await noAprobo(LEAD)).toEqual({ ok: true });
    expect(e.fotosLlamadas).toBe(0);
    expect(e.rpc).toEqual([{ fn: "marcar_no_aprobo", args: { p_lead: LEAD, p_autor: UID } }]);
  });

  it("un lead que no ve (de otro asesor) o que no pagó el diseño: no hace nada", async () => {
    e.visible = false;
    expect(await noAprobo(LEAD)).toMatchObject({ ok: false });
    e.visible = true;
    e.lead = { pago_estado: "nada", estado: "contactado" };
    expect(await noAprobo(LEAD)).toMatchObject({ ok: false });
    e.lead = { pago_estado: "anticipo", estado: "aprobado" };
    expect(await noAprobo(LEAD)).toMatchObject({ ok: false });
    expect(e.fotosLlamadas + e.rpc.length).toBe(0);
  });
});

describe("W8: enviar al cliente (propuesta, ajuste, saldo, render)", () => {
  it("el asesor del lead envía el correo y queda en el historial a su nombre", async () => {
    e.rol = "asesor";
    expect(await enviarAvisoCliente(LEAD, "render")).toEqual({ ok: true });
    expect(e.correos).toBe(1);
    expect(e.actividades[0]).toMatchObject({ lead_id: LEAD, autor_id: UID, tipo: "operflow", detalle: "Se le envió al cliente por correo: el render" });
  });

  it("sin correo del cliente, lead ajeno o tipo inventado: no envía nada", async () => {
    e.correoOk = false;
    expect(await enviarAvisoCliente(LEAD, "propuesta")).toMatchObject({ ok: false });
    expect(e.actividades).toHaveLength(0);
    e.correoOk = true;
    e.visible = false;
    expect(await enviarAvisoCliente(LEAD, "propuesta")).toMatchObject({ ok: false });
    e.visible = true;
    expect(await enviarAvisoCliente(LEAD, "otro" as "render")).toMatchObject({ ok: false });
    expect(e.correos).toBe(1);
  });

  it("con los cobros en pausa no se anuncia el saldo", async () => {
    vi.stubEnv("COBROS_LEADS_ACTIVOS", "");
    expect(await enviarAvisoCliente(LEAD, "saldo_listo")).toMatchObject({ ok: false });
    expect(e.correos).toBe(0);
  });
});

describe("borrar cliente", () => {
  it("pide escribir BORRAR", async () => {
    expect(await borrarCliente(LEAD, "borrar")).toMatchObject({ ok: false });
    expect(e.fotosLlamadas + e.rpc.length).toBe(0);
  });

  it("gerencia: borra fotos y luego datos; avisa si el cliente quedó borrado del todo", async () => {
    e.respuesta = { ok: true, resultado: "borrado" };
    expect(await borrarCliente(LEAD, "BORRAR")).toEqual({ ok: true, borrado: true });
    expect(e.fotosLlamadas).toBe(1);
    expect(e.rpc[0]).toMatchObject({ fn: "borrar_datos_cliente", args: { p_motivo: "borrar" } });
  });
});

describe("pago a mano: lo que se vio es lo que se registra", () => {
  it("si el valor cambió desde que gerencia lo vio, no registra nada", async () => {
    expect(await marcarPagoManual(LEAD, "transferencia", 6_000_000)).toMatchObject({ ok: false });
    expect(e.rpc).toHaveLength(0);
  });

  it("si la base no lo cuenta (repetido o valor cambiado), avisa que NO cuenta", async () => {
    e.respuesta = { ok: true, nuevo_aprobado: false, alerta: "valor_cambio" };
    const r = await marcarPagoManual(LEAD, "transferencia", 6_700_000);
    expect(r).toMatchObject({ ok: false });
    expect(JSON.stringify(r)).toContain("NO cuenta");
  });
});

describe("marcar resuelto un pago", () => {
  it("solo gerencia, con nota, y a su nombre", async () => {
    e.rol = "asesor";
    expect(await resolverPago(LEAD, 7, "devuelto en MP", "devuelto")).toMatchObject({ ok: false });
    expect(e.rpc).toHaveLength(0);
    e.rol = "gerencia";
    expect(await resolverPago(LEAD, 7, "  ", "devuelto")).toMatchObject({ ok: false });
    expect(await resolverPago(LEAD, 7, "Devuelto en MP el 20/11", "devuelto")).toEqual({ ok: true });
    expect(e.rpc[0]).toMatchObject({ fn: "resolver_pago", args: { p_pago_id: 7, p_autor: UID, p_nota: "Devuelto en MP el 20/11", p_resultado: "devuelto" } });
  });
});

describe("resolver: solo dos resultados válidos", () => {
  it("un resultado inventado se rechaza sin tocar la base", async () => {
    expect(await resolverPago(LEAD, 7, "nota válida", "otro" as "devuelto")).toMatchObject({ ok: false });
    expect(e.rpc).toHaveLength(0);
  });
});

describe("W7 · pago a mano con cobros en pausa", () => {
  it("no registra pagos de un lead real", async () => {
    vi.stubEnv("COBROS_LEADS_ACTIVOS", "");
    vi.stubEnv("VERCEL_ENV", "production");
    const r = await marcarPagoManual(LEAD, "transferencia", 6_700_000);
    expect(JSON.stringify(r)).toContain("pausa");
    expect(e.rpc).toHaveLength(0);
  });

  it("sí registra el pago de un lead de ensayo (no mueve dinero)", async () => {
    vi.stubEnv("COBROS_LEADS_ACTIVOS", "");
    vi.stubEnv("VERCEL_ENV", "production");
    e.esPrueba = true;
    expect(await marcarPagoManual(LEAD, "ensayo W7", 6_700_000)).toEqual({ ok: true });
    expect(e.rpc[0]).toMatchObject({ fn: "registrar_pago_manual" });
  });
});

describe("W8: arreglos del validador en las acciones", () => {
  it("el servidor no envía un mensaje que no aplica, ni más de la cuenta", async () => {
    e.permitido = false;
    expect(await enviarAvisoCliente(LEAD, "saldo_listo")).toMatchObject({ ok: false, error: "Ese mensaje no aplica hoy a este cliente." });
    e.permitido = true;
    e.dentro = false;
    expect(await enviarAvisoCliente(LEAD, "propuesta")).toMatchObject({ ok: false });
    expect(e.correos).toBe(0);
  });

  it("'No aprobó' de un cliente con la autorización vieja avisa a gerencia", async () => {
    e.respuesta = { ok: true, alertas: ["autorizacion_vieja"] };
    expect(await noAprobo(LEAD)).toEqual({ ok: true });
    expect(e.alertasGerencia).toEqual([{ alertas: ["autorizacion_vieja"], leadId: LEAD }]);
  });
});

describe("medidas antes de diseñar (2026-12-10)", () => {
  it("el pago del diseño a mano espera a que haya dirección", async () => {
    e.cobro = { ok: true, tipo: "diseno", monto: 300_000 };
    e.tieneDireccion = false;
    expect(await marcarPagoManual(LEAD, "transferencia", 300_000)).toMatchObject({ ok: false });
    expect(e.rpc).toHaveLength(0);
    e.tieneDireccion = true;
    expect(await marcarPagoManual(LEAD, "transferencia", 300_000)).toEqual({ ok: true });
  });

  it("el asesor guarda la dirección de su lead; una que no sirve o de un lead ajeno, no", async () => {
    e.rol = "asesor";
    expect(await ponerDireccion(LEAD, "Cra 5")).toMatchObject({ ok: false });
    e.visible = false;
    expect(await ponerDireccion(LEAD, "Carrera 5 # 22-10")).toMatchObject({ ok: false });
    expect(e.clienteActualizado).toHaveLength(0);
    e.visible = true;
    expect(await ponerDireccion(LEAD, " Carrera 5 #  22-10 ")).toEqual({ ok: true });
    expect(e.clienteActualizado).toEqual([{ direccion: "Carrera 5 # 22-10" }]);
  });

  it("solo gerencia habilita el saldo a mano", async () => {
    e.rol = "asesor";
    expect(await habilitarSaldo(LEAD)).toMatchObject({ ok: false });
    expect(e.rpc).toHaveLength(0);
    e.rol = "gerencia";
    expect(await habilitarSaldo(LEAD)).toEqual({ ok: true });
    expect(e.rpc).toEqual([{ fn: "habilitar_saldo", args: { p_lead: LEAD, p_autor: UID } }]);
  });
});
