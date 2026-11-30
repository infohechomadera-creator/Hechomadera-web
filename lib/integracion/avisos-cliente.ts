/**
 * W8 · Qué mensajes puede enviarle el asesor al cliente desde la ficha (contrato O7): la propuesta,
 * el ajuste de medidas, el saldo listo y el render del que no aprobó. Para cada uno arma el texto de
 * WhatsApp (al celular del cliente) y dice si se puede mandar por correo.
 */
import { textoAvisoCliente, type AvisoCliente } from "@/lib/email-notifications";
import { waCliente } from "@/lib/whatsapp";

export type LeadAvisos = {
  estado: string;
  pago_estado: string;
  ciudad: string;
  pago_token: string;
  valor_final: number | null;
  operflow_estado: string | null;
  operflow_url_render: string | null;
  operflow_render_vence_en: string | null;
  operflow_propuesta_vence_en: string | null;
  operflow_url_ajuste: string | null;
  operflow_valor_ajustado: number | null;
  operflow_ajuste_estado: string | null;
  operflow_ajuste_vence_en: string | null;
  clientes: { nombre: string; telefono: string | null; email: string | null; datos_borrados_at: string | null } | null;
};

export type AvisoPanel = { tipo: AvisoCliente; etiqueta: string; whatsapp: string | null; correo: boolean };

const ETIQUETA: Record<AvisoCliente, string> = {
  propuesta: "Propuesta (total, anticipo y render)",
  ajuste: "Valor con medidas (para que responda)",
  saldo_listo: "Saldo listo para pagar",
  render: "Render (no aprobó)",
};

const vigente = (iso: string | null, ahora: number) => !iso || new Date(iso).getTime() > ahora;

export function avisosDisponibles(
  l: LeadAvisos,
  { enlaceBase, monto, saldoCobrable, ahora = Date.now() }: { enlaceBase: string; monto: number | null; saldoCobrable: boolean; ahora?: number },
): AvisoPanel[] {
  const cli = l.clientes;
  if (!cli || cli.datos_borrados_at) return [];
  const tipos: AvisoCliente[] = [];
  if (l.estado === "propuesta_enviada" && l.pago_estado === "diseno" && l.valor_final) tipos.push("propuesta");
  if (l.operflow_ajuste_estado === "por_responder" && l.operflow_url_ajuste && vigente(l.operflow_ajuste_vence_en, ahora)) tipos.push("ajuste");
  if (saldoCobrable) tipos.push("saldo_listo");
  if (l.operflow_url_render && (l.estado === "no_aprobo" || l.operflow_estado === "no_aprobado") && vigente(l.operflow_render_vence_en, ahora)) {
    tipos.push("render");
  }
  return tipos.map((tipo) => {
    const m = textoAvisoCliente(tipo, { ...l, nombre: cli.nombre }, `${enlaceBase}/pago/lead/${l.pago_token}`, tipo === "propuesta" || tipo === "saldo_listo" ? monto : null);
    const texto = [...m.lineas, ...m.botones.map((b) => `${b.texto}: ${b.href}`)].join("\n\n");
    return { tipo, etiqueta: ETIQUETA[tipo], whatsapp: m.botones.length ? waCliente(cli.telefono, texto) : null, correo: Boolean(cli.email) && m.botones.length > 0 };
  });
}
