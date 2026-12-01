/** W8 · Detalles del MVP: la consulta pública de una orden dice poco y tiene tope; el contacto tiene tope. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const e = vi.hoisted(() => ({ dentro: true, claves: [] as string[] }));
vi.mock("@/lib/limite", () => ({
  dentroDelLimite: async (clave: string) => (e.claves.push(clave), e.dentro),
  ipDe: () => "1.2.3.4",
}));
vi.mock("@/lib/pagos/ordenes", () => ({
  getOrder: async () => ({
    order_id: "ord_abc_0123456789abcdef", status: "approved", total_cop: 450000,
    items: [{ title: "Mesa" }], payment: { id: 99, status: "approved" }, source_reference: "x",
  }),
}));
vi.mock("@/lib/mercadopago", () => ({ fetchLatestPaymentByExternalReference: async () => ({ ok: false, status: 404 }), normalizePaymentState: (s: string) => s }));

beforeEach(() => {
  e.dentro = true;
  e.claves.length = 0;
});

describe("GET /api/payments/orders/:id (pública)", () => {
  const pedir = async (id: string) => {
    const { GET } = await import("@/app/api/payments/orders/[orderId]/route");
    return GET(new Request(`http://local/api/payments/orders/${id}`), { params: Promise.resolve({ orderId: id }) });
  };

  it("devuelve solo el estado y el total, nunca los productos ni el pago", async () => {
    const r = await pedir("ord_abc_0123456789abcdef");
    expect(await r.json()).toEqual({ ok: true, order_id: "ord_abc_0123456789abcdef", status: "approved", total_cop: 450000 });
    expect(e.claves[0]).toBe("orden-publica:1.2.3.4");
  });

  it("con muchas consultas desde la misma conexión: 429; un id raro: 400", async () => {
    e.dentro = false;
    expect((await pedir("ord_abc_0123456789abcdef")).status).toBe(429);
    expect((await pedir("<script>")).status).toBe(400);
  });
});

describe("POST /api/contact", () => {
  it("con el tope superado no manda el correo (429)", async () => {
    e.dentro = false;
    const { POST } = await import("@/app/api/contact/route");
    const r = await POST(new Request("http://local/api/contact", { method: "POST", body: JSON.stringify({ name: "Ana", email: "a@b.co", city: "Barranquilla", message: "Hola, quiero una cocina." }) }));
    expect(r.status).toBe(429);
    expect(e.claves[0]).toBe("contacto:1.2.3.4");
  });
});
