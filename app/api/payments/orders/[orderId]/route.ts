import { NextResponse } from "next/server";
import { fetchLatestPaymentByExternalReference, normalizePaymentState } from "@/lib/mercadopago";
import { getOrder } from "@/lib/pagos/ordenes";
import { dentroDelLimite, ipDe } from "@/lib/limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Consultas por minuto desde una misma conexión. */
const LIMITE_CONSULTA_ORDEN = 20;
const ID_ORDEN = /^[A-Za-z0-9_.:-]{4,120}$/;

/**
 * GET /api/payments/orders/:orderId  (pública, sin sesión)
 * Solo dice el estado y el total de una orden (W8: antes devolvía la orden entera, con productos y
 * datos del pago). El detalle completo está en el panel de gerencia. Con tope por conexión.
 */
export async function GET(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const sinCache = { "Cache-Control": "no-store" };
  if (!ID_ORDEN.test(orderId)) return NextResponse.json({ ok: false, error: "Orden inválida" }, { status: 400, headers: sinCache });
  if (!(await dentroDelLimite(`orden-publica:${ipDe(request)}`, LIMITE_CONSULTA_ORDEN))) {
    return NextResponse.json({ ok: false, error: "Demasiadas consultas; intenta en un minuto" }, { status: 429, headers: sinCache });
  }

  const stored = await getOrder(orderId);
  if (stored) {
    return NextResponse.json({ ok: true, order_id: orderId, status: stored.status, total_cop: stored.total_cop }, { headers: sinCache });
  }

  const result = await fetchLatestPaymentByExternalReference(orderId);
  if (!result.ok) {
    return NextResponse.json({ ok: false, order_id: orderId, error: "No encontramos esa orden" }, { status: result.status === 404 ? 404 : 502, headers: sinCache });
  }
  const p = result.payment;
  return NextResponse.json(
    { ok: true, order_id: orderId, status: normalizePaymentState(p.status), total_cop: p.transaction_amount ?? null },
    { headers: sinCache },
  );
}
