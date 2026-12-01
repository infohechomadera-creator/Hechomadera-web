/** W8 · Lo que el cliente ve en su enlace: propuesta, render y ajuste (nunca si sus datos se borraron). */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/servidor", () => ({ clienteSistema: () => ({}) }));

import { proyectoCliente } from "@/lib/pagos/lead";

const base = {
  estado: "propuesta_enviada",
  valor_final: 20_000_000,
  operflow_estado: "en_curso",
  operflow_url_propuesta: "https://operflow.test/p/1",
  operflow_propuesta_vence_en: "2099-01-01T00:00:00Z",
  operflow_url_render: "https://operflow.test/r/1",
  operflow_render_vence_en: "2099-01-01T00:00:00Z",
  operflow_url_ajuste: null,
  operflow_valor_ajustado: null,
  operflow_ajuste_estado: null,
  operflow_ajuste_vence_en: null,
  clientes: { datos_borrados_at: null },
};

describe("proyectoCliente", () => {
  it("con la propuesta lista muestra total, render y propuesta", () => {
    expect(proyectoCliente(base)).toMatchObject({ valorFinal: 20_000_000, urlRender: "https://operflow.test/r/1", urlPropuesta: "https://operflow.test/p/1", noAprobo: false });
  });

  it("no aprobó: solo el render (sin la propuesta), y nada si venció", () => {
    const r = proyectoCliente({ ...base, estado: "no_aprobo", operflow_estado: "no_aprobado" });
    expect(r).toMatchObject({ valorFinal: null, urlPropuesta: null, urlRender: "https://operflow.test/r/1", noAprobo: true });
    expect(proyectoCliente({ ...base, estado: "no_aprobo", operflow_render_vence_en: "2020-01-01T00:00:00Z" })).toBeNull();
  });

  it("ajuste por responder trae el enlace para responder", () => {
    const r = proyectoCliente({
      ...base, estado: "aprobado", operflow_url_render: null,
      operflow_ajuste_estado: "por_responder", operflow_url_ajuste: "https://operflow.test/a/1", operflow_valor_ajustado: 22_000_000,
    });
    expect(r).toMatchObject({ valorFinal: null, ajuste: { valor: 22_000_000, url: "https://operflow.test/a/1" } });
  });

  it("si los datos del cliente se borraron, no se muestra nada", () => {
    expect(proyectoCliente({ ...base, clientes: { datos_borrados_at: "2026-11-30" } })).toBeNull();
  });
});
