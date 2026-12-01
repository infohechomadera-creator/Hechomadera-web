import { afterEach, describe, expect, it, vi } from "vitest";
import { cobroPermitido, topeCobroCOP, totalItems } from "@/lib/pagos/tope";
import { crearPreferencia } from "@/lib/pagos/preferencia";

const item = (unit_price: number, quantity = 1) => ({ title: "x", quantity, unit_price, currency_id: "COP" as const });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Tope de prueba de cada cobro (pagos reales con la tarjeta de Alberto)", () => {
  it("sin la variable, el tope es $1.000 (a prueba de olvidos)", () => {
    vi.stubEnv("COBRO_TOPE_COP", "");
    expect(topeCobroCOP()).toBe(1000);
  });

  it("solo se quita con sin_tope; un valor raro o más alto deja $1.000", () => {
    vi.stubEnv("COBRO_TOPE_COP", "sin_tope");
    expect(topeCobroCOP()).toBeNull();
    for (const raro of ["5000", "1000000", "abc", "-1", "0", "1e3", " 900x"]) {
      vi.stubEnv("COBRO_TOPE_COP", raro);
      expect(topeCobroCOP()).toBe(1000);
    }
    vi.stubEnv("COBRO_TOPE_COP", "800");
    expect(topeCobroCOP()).toBe(800);
  });

  it("deja $1.000 exactos y bloquea $1.001, también sumando cantidades", () => {
    vi.stubEnv("COBRO_TOPE_COP", "");
    expect(cobroPermitido([item(1000)]).ok).toBe(true);
    expect(cobroPermitido([item(1001)]).ok).toBe(false);
    expect(cobroPermitido([item(600, 2)]).ok).toBe(false);
    expect(cobroPermitido([item(500), item(501)]).ok).toBe(false);
  });

  it("valores raros nunca pasan, ni sin tope", () => {
    vi.stubEnv("COBRO_TOPE_COP", "sin_tope");
    expect(totalItems([])).toBeNaN();
    for (const malo of [[item(0)], [item(-5)], [item(10.5)], [item(Number.NaN)], [item(100, 0)]]) {
      expect(cobroPermitido(malo).ok).toBe(false);
    }
    expect(cobroPermitido([item(300_000)]).ok).toBe(true);
  });

  it("crearPreferencia no llama a Mercado Pago si el cobro supera el tope", async () => {
    vi.stubEnv("COBRO_TOPE_COP", "");
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "APP_USR-falso");
    const fetchFalso = vi.fn();
    vi.stubGlobal("fetch", fetchFalso);
    const r = await crearPreferencia({ ordenId: "ord_1", items: [item(300_000)] });
    expect(r).toMatchObject({ ok: false, status: 403 });
    expect(r.ok ? "" : r.error).toMatch(/tope de prueba de \$1\.000/);
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it("con $1.000 sí crea el cobro", async () => {
    vi.stubEnv("COBRO_TOPE_COP", "");
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "APP_USR-falso");
    vi.stubEnv("VERCEL_ENV", "production");
    const fetchFalso = vi.fn(async () => new Response(JSON.stringify({ id: "p1", init_point: "https://mp.test/pagar" }), { status: 201 }));
    vi.stubGlobal("fetch", fetchFalso);
    const r = await crearPreferencia({ ordenId: "ord_1", items: [item(1000)] });
    expect(r).toMatchObject({ ok: true, url: "https://mp.test/pagar" });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });
});

describe("El tope también frena el reuso de un cobro viejo", () => {
  it("buscarOrdenAbierta no devuelve un cobro más alto que el tope (ni consulta la base)", async () => {
    vi.stubEnv("COBRO_TOPE_COP", "");
    const { buscarOrdenAbierta } = await import("@/lib/pagos/ordenes");
    expect(await buscarOrdenAbierta("lead-1", "diseno", 150_000)).toBeNull();
  });
});
