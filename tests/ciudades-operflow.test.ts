/**
 * Contrato v0.4 · la web consulta GET {OPERFLOW_URL}/api/v1/ciudades y ofrece solo las ciudades que
 * Operflow también acepta. Si Operflow no responde, sigue con su propia lista.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ciudadesOperflow, cruzarCiudades, normalizarCiudad } from "@/lib/integracion/ciudades";

let pedido: { url: string; init?: RequestInit } | null = null;
let respuesta: () => Response = () => new Response(JSON.stringify({ ciudades: ["Barranquilla", "Santa Marta"] }));

beforeEach(() => {
  pedido = null;
  vi.stubEnv("OPERFLOW_URL", "https://operflow.test/");
  vi.stubEnv("OPERFLOW_API_KEY", "clave");
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => ((pedido = { url, init }), respuesta()));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("ciudades de Operflow", () => {
  it("pide /api/v1/ciudades con la clave y devuelve la lista", async () => {
    expect(await ciudadesOperflow()).toEqual(["Barranquilla", "Santa Marta"]);
    expect(pedido?.url).toBe("https://operflow.test/api/v1/ciudades");
    expect((pedido?.init?.headers as Record<string, string>).Authorization).toBe("Bearer clave");
  });

  it("sin conexión, con error o con una respuesta rara: null (no se cae nada)", async () => {
    respuesta = () => new Response("{}", { status: 500 });
    expect(await ciudadesOperflow()).toBeNull();
    respuesta = () => new Response(JSON.stringify({ ciudades: "Barranquilla" }));
    expect(await ciudadesOperflow()).toBeNull();
    respuesta = () => {
      throw new Error("caído");
    };
    expect(await ciudadesOperflow()).toBeNull();
    vi.stubEnv("OPERFLOW_URL", "");
    expect(await ciudadesOperflow()).toBeNull();
  });

  it("descarta lo que no es texto", async () => {
    respuesta = () => new Response(JSON.stringify({ ciudades: ["Santa Marta", 3, "", null] }));
    expect(await ciudadesOperflow()).toEqual(["Santa Marta"]);
  });
});

describe("cruce con las ciudades de la web", () => {
  it("compara sin tildes ni mayúsculas", () => {
    expect(normalizarCiudad("  Bogotá ")).toBe("bogota");
    expect(cruzarCiudades(["barranquilla", "SANTA MARTA", "Bogotá"])).toEqual({
      ciudades: ["Barranquilla", "Santa Marta"],
      faltanEnOperflow: [],
      consultado: true,
    });
  });

  it("una ciudad que Operflow no tiene no se ofrece y se avisa a gerencia", () => {
    expect(cruzarCiudades(["Santa Marta"])).toEqual({ ciudades: ["Santa Marta"], faltanEnOperflow: ["Barranquilla"], consultado: true });
  });

  it("sin respuesta de Operflow, o sin ninguna en común, se ofrecen las de la web", () => {
    expect(cruzarCiudades(null)).toEqual({ ciudades: ["Barranquilla", "Santa Marta"], faltanEnOperflow: [], consultado: false });
    expect(cruzarCiudades(["Cali"])).toMatchObject({ ciudades: ["Barranquilla", "Santa Marta"], faltanEnOperflow: ["Barranquilla", "Santa Marta"] });
  });
});
