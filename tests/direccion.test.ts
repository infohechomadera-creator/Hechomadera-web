/** Medidas antes de diseñar (2026-12-10): el diseño no se cobra sin la dirección donde el equipo va a medir. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { limpiarDireccion } from "@/lib/direccion";

const TOKEN = "a".repeat(64);
const e = vi.hoisted(() => ({
  direccion: null as string | null,
  pagoEstado: "nada",
  saldoHabilitado: null as string | null,
  guardadas: [] as { tabla: string; cambios: unknown; id: unknown }[],
  guardaOk: true,
  ordenes: 0,
}));

vi.mock("@/lib/precios/fuente", () => ({
  obtenerPrecios: async () => ({
    tablas: { "Santa Marta": { valor_diseno: { cocina: 300_000 }, anticipo_pct: 35 } },
    origen: { "Santa Marta": "supabase" },
  }),
}));
vi.mock("@/lib/pagos/ordenes", () => ({
  buscarOrdenAbierta: async () => null,
  borrarOrdenSinPago: async () => undefined,
  crearOrdenId: () => "ord_x_0000000000000000",
  guardarOrdenNueva: async () => (e.ordenes++, true),
  ponerPreferencia: async () => undefined,
}));
vi.mock("@/lib/pagos/preferencia", () => ({ crearPreferencia: async () => ({ ok: true, preferenciaId: "p", url: "https://mp.test/pagar" }) }));
vi.mock("@/lib/pagos/tope", () => ({ cobroPermitido: () => ({ ok: true }) }));
vi.mock("@/lib/supabase/servidor", () => ({
  clienteSistema: () => ({
    from: (tabla: string) => {
      const q: Record<string, unknown> = {};
      let cambios: unknown = null;
      let id: unknown = null;
      q.select = () => q;
      q.is = () => q;
      q.eq = (_c: string, v: unknown) => ((id = v), q);
      q.update = (c: unknown) => ((cambios = c), q);
      q.maybeSingle = async () => ({
        data: {
          id: "lead-1", producto: "cocina", ciudad: "Santa Marta", pago_estado: e.pagoEstado, estado: "contactado",
          valor_final: e.pagoEstado === "anticipo" ? 20_000_000 : null, valor_final_medido: null, saldo_habilitado_at: e.saldoHabilitado,
          operflow_estado: null, es_prueba: false, cliente_id: "cli-1",
          clientes: { datos_borrados_at: null, direccion: e.direccion }, pagos: [],
        },
        error: null,
      });
      q.then = (r: (v: unknown) => unknown) => {
        if (cambios) e.guardadas.push({ tabla, cambios, id });
        return r({ data: e.guardaOk ? [{ id }] : [], error: null });
      };
      return q;
    },
  }),
}));

import { iniciarCobroLead, leerCobroLead } from "@/lib/pagos/lead";

beforeEach(() => {
  Object.assign(e, { direccion: null, pagoEstado: "nada", saldoHabilitado: null, guardaOk: true, ordenes: 0 });
  e.guardadas.length = 0;
});

describe("dirección antes de pagar el diseño", () => {
  it("sin dirección, o con una que no sirve, no se cobra ni se guarda nada", async () => {
    for (const mala of [undefined, "", "   ", "cra 5", "x".repeat(301), 123, { a: 1 }, null]) {
      expect(await iniciarCobroLead(TOKEN, mala)).toMatchObject({ ok: false, status: 400 });
    }
    expect(e.guardadas).toHaveLength(0);
    expect(e.ordenes).toBe(0);
  });

  it("con dirección: se guarda limpia en el cliente de ese enlace y se crea el cobro", async () => {
    expect(await iniciarCobroLead(TOKEN, "  Carrera 5 # 22-10\n  apto 301 ")).toEqual({ ok: true, url: "https://mp.test/pagar" });
    expect(e.guardadas).toEqual([{ tabla: "clientes", cambios: { direccion: "Carrera 5 # 22-10 apto 301" }, id: "cli-1" }]);
    expect(e.ordenes).toBe(1);
  });

  it("si ya hay dirección se puede pagar sin escribirla otra vez, o cambiarla", async () => {
    e.direccion = "Calle 10 # 4-20, El Prado";
    expect(await iniciarCobroLead(TOKEN)).toMatchObject({ ok: true });
    expect(e.guardadas).toHaveLength(0);
    expect(await iniciarCobroLead(TOKEN, "Calle 22 # 1-05, Rodadero")).toMatchObject({ ok: true });
    expect(e.guardadas).toHaveLength(1);
  });

  it("si no se pudo guardar, no se cobra", async () => {
    e.guardaOk = false;
    expect(await iniciarCobroLead(TOKEN, "Calle 22 # 1-05, Rodadero")).toMatchObject({ ok: false, status: 500 });
    expect(e.ordenes).toBe(0);
  });

  it("en el saldo no se pide ni se cambia la dirección", async () => {
    Object.assign(e, { pagoEstado: "anticipo", saldoHabilitado: "2026-12-10T00:00:00Z" });
    expect(await iniciarCobroLead(TOKEN, "Calle 22 # 1-05, Rodadero")).toMatchObject({ ok: true });
    expect(e.guardadas).toHaveLength(0);
  });

  it("lo que se le pasa a la página dice si hay dirección, pero no cuál es", async () => {
    e.direccion = "Calle 10 # 4-20, El Prado";
    const info = await leerCobroLead(TOKEN);
    expect(info?.tieneDireccion).toBe(true);
    expect(JSON.stringify(info)).not.toContain("Calle 10");
    expect(readFileSync("app/pago/lead/[token]/page.tsx", "utf8")).not.toMatch(/\.direccion\b/);
  });
});

describe("limpiarDireccion", () => {
  it("quita caracteres invisibles y espacios de más, y exige entre 8 y 300 letras", () => {
    expect(limpiarDireccion("Cra 5\u0000​ #  22-10")).toBe("Cra 5 # 22-10");
    expect(limpiarDireccion("a".repeat(300))).toHaveLength(300);
    expect(limpiarDireccion("corta")).toBeNull();
  });
});
