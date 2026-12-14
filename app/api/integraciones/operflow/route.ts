import { createHash } from "node:crypto";
import { NextResponse, after } from "next/server";
import { LIMITE_IP_POR_MINUTO, registrarEvento } from "@/lib/integracion/operflow";
import { ENCABEZADO_FIRMA, firmaOperflowValida } from "@/lib/integracion/firma";
import { limpiarDatosAviso, EVENTOS_B, type EventoB } from "@/lib/integracion/avisos";
import { dentroDelLimite, ipDe } from "@/lib/limite";
import { clienteSistema } from "@/lib/supabase/servidor";
import { avisarClienteOperflow, avisarGerenciaOperflow, type AvisoCliente } from "@/lib/email-notifications";
import { cobrosLeadsActivos } from "@/lib/pagos/procesar";
import { vencerCobrosAbiertos } from "@/lib/pagos/preferencia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ID_EXTERNO = /^lead_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const MAX_CUERPO = 20_000;
const EVENTO_NUEVO = /^[a-z][a-z0-9_]{0,39}$/;

const texto = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);

type Resultado = { ok: boolean; repetido?: boolean; viejo?: boolean; alertas?: string[]; cliente?: AvisoCliente | null; cerrar_cobros?: boolean };

/**
 * Mensaje B del contrato (O7/O7b): Operflow → Web "aviso de cambio".
 * POST /api/integraciones/operflow   X-Operflow-Firma: t=…,v1=…  (ver lib/integracion/firma.ts)
 * Solo se acepta firmado. Los repetidos se reconocen por `aviso_id` (o, si no viene, por el cuerpo):
 * se responde 200 sin repetir nada.
 */
export async function POST(request: Request) {
  const responder = async (estado: number, cuerpo: object, detalle?: string) => {
    await registrarEvento({ direccion: "entrada", mensaje: "B", estado_http: estado, detalle });
    return NextResponse.json(cuerpo, { status: estado, headers: { "Cache-Control": "no-store" } });
  };

  if (!process.env.OPERFLOW_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Integración no configurada" }, { status: 503 });
  }
  if (!(await dentroDelLimite(`operflow-b-ip:${ipDe(request)}`, LIMITE_IP_POR_MINUTO))) {
    return NextResponse.json({ error: "Demasiadas solicitudes; intenta en un minuto" }, { status: 429 });
  }
  const cuerpo = await request.text().catch(() => "");
  if (cuerpo.length > MAX_CUERPO) return responder(413, { error: "Cuerpo demasiado grande" });
  const firma = firmaOperflowValida(request.headers.get(ENCABEZADO_FIRMA), cuerpo, process.env.OPERFLOW_WEBHOOK_SECRET);
  if (!firma.ok) return responder(401, { error: "Firma inválida" }, `firma ${firma.motivo}`);

  let aviso: Record<string, unknown>;
  try {
    aviso = JSON.parse(cuerpo);
  } catch {
    return responder(400, { error: "JSON inválido" });
  }
  if (!aviso || typeof aviso !== "object" || Array.isArray(aviso)) return responder(400, { error: "JSON inválido" });
  const evento = aviso.evento as EventoB;
  const lead = typeof aviso.id_externo === "string" ? aviso.id_externo.match(ID_EXTERNO)?.[1] : undefined;
  const { datos, malos } = limpiarDatosAviso(aviso.datos);
  const fecha = typeof aviso.fecha === "string" ? new Date(aviso.fecha) : null;
  // Fecha válida y no del futuro (con 5 minutos de margen); si no, la de llegada.
  const fechaAviso =
    fecha && !Number.isNaN(fecha.getTime()) && fecha.getTime() <= Date.now() + 300_000 ? fecha.toISOString() : new Date().toISOString();
  // Contrato v0.4: un evento firmado que la web no conoce se responde 200 y se anota (con 400, Operflow
  // lo daría por fallido). Solo se acepta un nombre de evento corto y limpio.
  if (lead && typeof aviso.evento === "string" && EVENTO_NUEVO.test(aviso.evento) && !EVENTOS_B.includes(evento)) {
    const { error: sinLead } = await clienteSistema()
      .from("actividades")
      .insert({ lead_id: lead, autor_id: null, tipo: "operflow", detalle: `Operflow mandó un aviso que la web todavía no conoce: ${aviso.evento}` });
    if (sinLead) {
      return sinLead.code === "23503"
        ? responder(404, { error: "No existe ese proyecto en la web" }, `lead ${lead.slice(0, 8)}`)
        : responder(500, { error: "No se pudo registrar" }, "error de base");
    }
    after(() => avisarGerenciaOperflow({ alertas: ["evento_desconocido"], leadId: lead }).catch(() => undefined));
    return responder(200, { ok: true, conocido: false }, `evento desconocido ${aviso.evento} lead ${lead.slice(0, 8)}`);
  }
  const campos = [...(EVENTOS_B.includes(evento) ? [] : ["evento"]), ...(lead ? [] : ["id_externo"]), ...malos.map((c) => `datos.${c}`)];
  if (campos.length) return responder(400, { error: "Datos inválidos", campos }, campos.join(","));

  // Contrato O6: cada aviso trae su `aviso_id`; un reintento trae el mismo aunque cambie otro byte.
  const avisoId = texto(aviso.aviso_id, 200);
  const huella = createHash("sha256")
    .update(avisoId ? `aviso_id:${lead}:${avisoId}` : cuerpo)
    .digest("hex");
  const { data, error } = await clienteSistema().rpc("registrar_aviso_operflow", {
    p_huella: huella,
    p_lead: lead,
    p_evento: evento,
    p_proyecto_id: texto(aviso.proyecto_id, 120),
    p_etapa: texto(aviso.etapa, 80),
    p_estado: texto(aviso.estado, 40),
    // La fecha del aviso ordena los avisos: uno más viejo que el último aplicado no cambia nada.
    p_fecha: fechaAviso,
    p_datos: datos,
  });
  if (error) return responder(500, { error: "No se pudo registrar" }, "error de base");
  const r = data as Resultado;
  if (!r.ok) return responder(404, { error: "No existe ese proyecto en la web" }, `lead ${lead!.slice(0, 8)}`);

  // Lo que sigue (Mercado Pago y correos) no frena la respuesta a Operflow.
  if (!r.repetido && !r.viejo) after(() => despues(lead!, r));
  return responder(200, { ok: true, repetido: Boolean(r.repetido) }, `${evento} lead ${lead!.slice(0, 8)}`);
}

async function despues(leadId: string, r: Resultado) {
  if (r.cerrar_cobros) await vencerCobrosAbiertos(leadId, { soloLead: true }).catch(() => undefined);
  if (r.alertas?.length) await avisarGerenciaOperflow({ alertas: r.alertas, leadId }).catch(() => undefined);
  // El saldo solo se anuncia si de verdad se puede cobrar en línea (cobros en pausa = no).
  if (r.cliente && (r.cliente !== "saldo_listo" || cobrosLeadsActivos())) {
    const enviado = await avisarClienteOperflow({ tipo: r.cliente, leadId }).catch(() => false);
    if (enviado) {
      await clienteSistema()
        .from("actividades")
        .insert({ lead_id: leadId, autor_id: null, tipo: "operflow", detalle: `Se le envió al cliente por correo: ${ETIQUETA_AVISO[r.cliente]}` })
        .then(undefined, () => undefined);
    }
  }
}

const ETIQUETA_AVISO: Record<AvisoCliente, string> = {
  propuesta: "la propuesta",
  ajuste: "el valor con medidas para que responda",
  saldo_listo: "el saldo listo para pagar",
  render: "el render",
};
