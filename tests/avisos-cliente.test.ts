/** W8 · Mensajes al cliente desde la ficha: cuáles aparecen, el texto y el enlace de WhatsApp a SU celular. */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/servidor", () => ({ clienteSistema: () => ({}) }));

import { avisosDisponibles, type LeadAvisos } from "@/lib/integracion/avisos-cliente";
import { waCliente } from "@/lib/whatsapp";

const base: LeadAvisos = {
  estado: "propuesta_enviada",
  pago_estado: "diseno",
  ciudad: "Barranquilla",
  pago_token: "a".repeat(64),
  valor_final: 20_000_000,
  operflow_estado: "en_curso",
  operflow_url_render: "https://operflow.test/r/1",
  operflow_render_vence_en: "2027-02-28T00:00:00Z",
  operflow_propuesta_vence_en: null,
  operflow_url_ajuste: null,
  operflow_valor_ajustado: null,
  operflow_ajuste_estado: null,
  operflow_ajuste_vence_en: null,
  clientes: { nombre: "Ana Pérez", telefono: "300 123 4567", email: "ana@correo.test", datos_borrados_at: null },
};
const opciones = { enlaceBase: "https://web.test", monto: 6_700_000, saldoCobrable: false, ahora: Date.parse("2026-11-30T12:00:00Z") };

describe("waCliente", () => {
  it("acepta celulares colombianos con o sin +57 y rechaza lo demás", () => {
    expect(waCliente("300 123 4567", "hola")).toBe("https://wa.me/573001234567?text=hola");
    expect(waCliente("+57 300-123-4567", "hola")).toBe("https://wa.me/573001234567?text=hola");
    expect(waCliente("6051234567", "hola")).toBeNull();
    expect(waCliente(null, "hola")).toBeNull();
  });
});

describe("avisosDisponibles", () => {
  it("propuesta lista: texto con total, anticipo, render y el enlace a la página del cliente", () => {
    const [a] = avisosDisponibles(base, opciones);
    expect(a).toMatchObject({ tipo: "propuesta", correo: true });
    const texto = decodeURIComponent(a.whatsapp!.split("?text=")[1]);
    expect(texto).toMatch(/^Hola Ana, tu propuesta de cocina en Barranquilla está lista\./);
    expect(texto).toContain("6.700.000");
    expect(texto).toContain("Ver tu render: https://operflow.test/r/1");
    expect(texto).toContain(`Ver tu propuesta: https://web.test/pago/lead/${"a".repeat(64)}`);
  });

  it("no aprobó: solo el render, y nada si el enlace ya venció", () => {
    const noAprobo = { ...base, estado: "no_aprobo", operflow_estado: "no_aprobado" };
    expect(avisosDisponibles(noAprobo, opciones).map((a) => a.tipo)).toEqual(["render"]);
    expect(avisosDisponibles({ ...noAprobo, operflow_render_vence_en: "2026-11-01T00:00:00Z" }, opciones)).toEqual([]);
  });

  it("ajuste por responder lleva el enlace de Operflow para que el cliente responda", () => {
    const ajuste = {
      ...base, estado: "aprobado", pago_estado: "anticipo",
      operflow_ajuste_estado: "por_responder", operflow_url_ajuste: "https://operflow.test/a/1", operflow_valor_ajustado: 22_000_000,
    };
    const [a] = avisosDisponibles(ajuste, opciones);
    expect(a.tipo).toBe("ajuste");
    expect(decodeURIComponent(a.whatsapp!)).toContain("Ver y responder: https://operflow.test/a/1");
  });

  it("cliente con datos borrados: no hay nada que enviar; sin correo: solo WhatsApp", () => {
    expect(avisosDisponibles({ ...base, clientes: { ...base.clientes!, datos_borrados_at: "2026-11-30" } }, opciones)).toEqual([]);
    expect(avisosDisponibles({ ...base, clientes: { ...base.clientes!, email: null } }, opciones)[0].correo).toBe(false);
  });
});
