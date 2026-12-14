/**
 * Bandeja de salida a Operflow (W5), según docs/CONTRATO-INTEGRACION.md:
 *  A · crear proyecto con brief (al pagar el diseño)   POST {OPERFLOW_URL}/api/v1/proyectos
 *  C · pago registrado (anticipo o saldo)              POST {OPERFLOW_URL}/api/v1/proyectos/{id_externo}/pagos
 *  E · no aprobó: archivar y devolver el render       POST {OPERFLOW_URL}/api/v1/proyectos/{id_externo}/eliminar
 *  F · valor corregido a mano (contrato v0.2, O9b de Operflow; se apaga con MENSAJE_F_ACTIVO = false)
 *                                                      POST {OPERFLOW_URL}/api/v1/proyectos/{id_externo}/valor
 *  G · asesor asignado o cambiado (contrato v0.3, O10b de Operflow)
 *                                                      POST {OPERFLOW_URL}/api/v1/proyectos/{id_externo}/asesor
 * La base deja el mensaje "pendiente"; aquí se arma el cuerpo (con los datos de ese momento) y se
 * envía. Si Operflow no está conectado o falla, queda pendiente y se reintenta (botón o tarea diaria).
 * Operflow no duplica: el `id_externo` es el mismo en cada intento.
 */
import { clienteSistema } from "@/lib/supabase/servidor";
import { CUBETA_FOTOS } from "@/lib/configurador/guardar";
import { registrarEvento } from "@/lib/integracion/operflow";
import { avisarGerenciaOperflow } from "@/lib/email-notifications";
import type { ConfiguracionGuardada } from "@/lib/leads";

export const SIN_CONEXION = "Operflow aún no está conectado (faltan OPERFLOW_URL u OPERFLOW_API_KEY).";
const MAX_INTENTOS = 12;
/** Contrato O3/O4: los enlaces de las fotos deben durar al menos 7 días (Operflow las copia después y reintenta). */
const VIDA_FOTOS_SEG = 8 * 24 * 3600;
/**
 * Mensaje F (contrato v0.2, 2026-12-01): Operflow lo aceptó en su hito O9b. Si se apaga (false),
 * los F quedan pendientes en la bandeja, sin salir.
 */
export const MENSAJE_F_ACTIVO = true;
export const F_EN_ESPERA = "Esperando que Operflow acepte el mensaje F (valor corregido a mano).";
/** Minutos que un C, E o F espera a que su A salga, antes de volver a la fila. */
const ESPERA_A_MIN = 30;

export const idExterno = (leadId: string) => `lead_${leadId}`;

type Mensaje = {
  id: number;
  lead_id: string;
  mensaje: "A" | "C" | "E" | "F" | "G";
  pago_id: number | null;
  intentos: number;
  cuerpo?: Record<string, unknown> | null;
  leads?: { es_prueba: boolean } | null;
};

export type LeadParaA = {
  id: string;
  producto: string;
  ciudad: string;
  rango_min: number | null;
  rango_max: number | null;
  configuracion: ConfiguracionGuardada & { notas_cliente?: string };
  clientes: { nombre: string; telefono: string | null; email: string | null; direccion: string | null } | null;
  asesor: { email: string } | null;
};

export function cuerpoA(
  lead: LeadParaA,
  fotos: string[],
  pago: { valor: number; referencia: string; fecha: string } | null,
) {
  const c = lead.configuracion ?? {};
  return {
    id_externo: idExterno(lead.id),
    producto: lead.producto,
    ciudad: lead.ciudad,
    cliente: {
      nombre: lead.clientes?.nombre ?? "",
      telefono: lead.clientes?.telefono ?? "",
      email: lead.clientes?.email ?? "",
      direccion: lead.clientes?.direccion ?? "",
    },
    asesor_email: lead.asesor?.email ?? "",
    configuracion: {
      forma: c.forma ?? "",
      diseno_base: c.diseno ?? "",
      colores: { cuerpos: c.color ?? "", frentes: c.color ?? "" },
      herrajes: c.herrajes ?? "",
      electrodomesticos: c.electrodomesticos ?? [],
      medidas_aprox_mm: c.medidas_mm ?? {},
      notas_cliente: c.notas_cliente ?? "",
    },
    rango_precio: { min: lead.rango_min ?? 0, max: lead.rango_max ?? 0, moneda: "COP" },
    archivos: fotos.map((url) => ({ tipo: "foto_espacio", url })),
    pago_diseno: pago ? { valor: pago.valor, moneda: "COP", referencia: pago.referencia, fecha: pago.fecha } : null,
  };
}

/** Solo enlaces https bien formados (el render lo abre el cliente). */
export function enlaceRender(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 500) return null;
  try {
    return new URL(v).protocol === "https:" ? v : null;
  } catch {
    return null;
  }
}

export const referenciaPago =(p: { mp_pago_id: number | null; orden_id: string }) =>
  p.mp_pago_id ? `mp_${p.mp_pago_id}` : `manual_${p.orden_id}`;

/**
 * Contrato v0.4: las fechas van en ISO 8601 con zona horaria (`...Z`). La base ya guarda con zona,
 * pero aquí se asegura el formato exacto. Una fecha ilegible se reemplaza por la de ahora.
 */
export function fechaConZona(v: string | null | undefined): string {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : new Date().toISOString();
}

export const YA_NO_EXISTE = "Operflow ya no tiene este proyecto: se borró a pedido del cliente (410). No se reintenta.";

/** Qué hacer con la respuesta de Operflow (contrato O3/O6). */
/** El primer motivo que trae Operflow en `errores` (texto corto y sin saltos), o null. */
export function motivoOperflow(json: Record<string, unknown> | null): string | null {
  if (!json || typeof json !== "object") return null;
  const errores = json.errores;
  const primero = Array.isArray(errores) ? (errores[0] as { mensaje?: unknown } | undefined) : undefined;
  return typeof primero?.mensaje === "string" ? primero.mensaje.replace(/\s+/g, " ").trim().slice(0, 160) || null : null;
}

export function decidir(
  status: number,
  intentos: number,
  mensaje?: Mensaje["mensaje"],
  motivo?: string | null,
): { estado: "enviado" | "pendiente" | "fallido" | "cancelado"; error: string | null; esperaMin: number } {
  if (status >= 200 && status < 300) return { estado: "enviado", error: null, esperaMin: 0 };
  const siguiente = intentos + 1;
  // 410: el proyecto se eliminó en Operflow (Ley 1581). Ya no existe; no tiene sentido reintentar.
  if (status === 410) return { estado: "cancelado", error: YA_NO_EXISTE, esperaMin: 0 };
  if (status === 400 || status === 422) return { estado: "fallido", error: `Operflow rechazó los datos (${status}). Revisar.`, esperaMin: 0 };
  if (status === 409 && mensaje === "G") {
    return { estado: "fallido", error: `El correo del asesor no está en el equipo de Operflow (409): ${motivo || "invitarlo en Equipo con ese correo y reenviar"}.`, esperaMin: 0 };
  }
  if (status === 409) {
    // F: Operflow explica por qué no aplicó el valor (sin propuesta, tipo que no cuadra, proyecto cerrado...).
    const error =
      mensaje === "F"
        ? `Operflow no aplicó el valor corregido (409): ${motivo || "revisar en Operflow"}.`
        : "Operflow dice que esa referencia de pago ya se usó en otro pago (409). Revisar.";
    return { estado: "fallido", error, esperaMin: 0 };
  }
  if (status === 413) return { estado: "fallido", error: "Operflow dice que el mensaje es demasiado grande (413). Revisar.", esperaMin: 0 };
  if (siguiente >= MAX_INTENTOS) return { estado: "fallido", error: `Operflow no respondió bien tras ${siguiente} intentos (${status || "sin conexión"}).`, esperaMin: 0 };
  const error =
    status === 401 || status === 403 ? `Operflow no aceptó la clave (${status}).` : status === 0 ? "Sin conexión con Operflow." : `Operflow respondió ${status}.`;
  return { estado: "pendiente", error, esperaMin: Math.min(24 * 60, 5 * 2 ** intentos) };
}

async function llamar(ruta: string, cuerpo: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  const base = (process.env.OPERFLOW_URL ?? "").replace(/\/$/, "");
  try {
    const res = await fetch(`${base}${ruta}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPERFLOW_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, json };
  } catch {
    return { status: 0, json: {} };
  }
}

async function armar(m: Mensaje): Promise<{ ruta: string; cuerpo: unknown } | null> {
  const db = clienteSistema();
  const ide = encodeURIComponent(idExterno(m.lead_id));
  if (m.mensaje === "E") return { ruta: `/api/v1/proyectos/${ide}/eliminar`, cuerpo: {} };
  if (m.mensaje === "G") {
    // El asesor se lee al enviar: varios cambios seguidos mandan siempre el vigente (null = sin asesor).
    const { data: lead } = await db.from("leads").select("asesor_id").eq("id", m.lead_id).maybeSingle<{ asesor_id: string | null }>();
    if (!lead) return null;
    const { data: asesor } = lead.asesor_id
      ? await db.from("perfiles").select("email").eq("id", lead.asesor_id).maybeSingle<{ email: string }>()
      : { data: null };
    return { ruta: `/api/v1/proyectos/${ide}/asesor`, cuerpo: { asesor_email: asesor?.email ?? null } };
  }
  if (m.mensaje === "F") return m.cuerpo ? { ruta: `/api/v1/proyectos/${ide}/valor`, cuerpo: { ...m.cuerpo, referencia: `valor_${m.id}` } } : null;
  if (m.mensaje === "C") {
    const { data: p } = await db
      .from("pagos")
      .select("tipo, monto, mp_pago_id, orden_id, pagado_at, creado_at")
      .eq("id", m.pago_id ?? -1)
      .maybeSingle();
    if (!p) return null;
    return {
      ruta: `/api/v1/proyectos/${ide}/pagos`,
      cuerpo: { tipo: p.tipo, valor: Number(p.monto), moneda: "COP", referencia: referenciaPago(p), fecha: fechaConZona(p.pagado_at ?? p.creado_at) },
    };
  }
  const { data: lead } = await db
    .from("leads")
    .select("id, producto, ciudad, rango_min, rango_max, configuracion, asesor_id, clientes(nombre, telefono, email, direccion), archivos(ruta)")
    .eq("id", m.lead_id)
    .maybeSingle<Omit<LeadParaA, "asesor"> & { asesor_id: string | null; archivos: { ruta: string }[] }>();
  if (!lead) return null;
  const [{ data: asesor }, { data: pago }] = await Promise.all([
    lead.asesor_id
      ? db.from("perfiles").select("email").eq("id", lead.asesor_id).maybeSingle<{ email: string }>()
      : Promise.resolve({ data: null }),
    db
      .from("pagos")
      .select("monto, mp_pago_id, orden_id, pagado_at, creado_at")
      .eq("lead_id", m.lead_id)
      .eq("tipo", "diseno")
      .eq("cuenta", true)
      .limit(1)
      .maybeSingle(),
  ]);
  const rutas = (lead.archivos ?? []).map((a) => a.ruta);
  let fotos: string[] = [];
  if (rutas.length) {
    const { data } = await db.storage.from(CUBETA_FOTOS).createSignedUrls(rutas, VIDA_FOTOS_SEG);
    fotos = (data ?? []).flatMap((f) => (f.signedUrl ? [f.signedUrl] : []));
  }
  return {
    ruta: "/api/v1/proyectos",
    cuerpo: cuerpoA(
      { ...lead, asesor: asesor ?? null },
      fotos,
      pago ? { valor: Number(pago.monto), referencia: referenciaPago(pago), fecha: fechaConZona(pago.pagado_at ?? pago.creado_at) } : null,
    ),
  };
}

/**
 * Envía los mensajes pendientes (de un lead o de todos). `forzar` ignora la espera entre
 * intentos (botón "Reenviar"). Devuelve cuántos quedaron enviados y pendientes.
 */
export async function enviarPendientes({ leadId, forzar = false, limite = 20 }: { leadId?: string; forzar?: boolean; limite?: number } = {}) {
  const db = clienteSistema();
  const ahora = new Date().toISOString();
  // El botón "Reenviar" (forzar) también vuelve a intentar los que fallaron, empezando de cero.
  if (forzar && leadId) {
    await db.from("mensajes_operflow").update({ estado: "pendiente", intentos: 0 }).eq("lead_id", leadId).eq("estado", "fallido");
  }
  let q = db
    .from("mensajes_operflow")
    .select("id, lead_id, mensaje, pago_id, intentos, cuerpo, leads!inner(es_prueba)")
    .eq("estado", "pendiente")
    .order("id")
    .limit(limite);
  // Cada entorno envía solo lo suyo: producción los leads reales; la vista previa y local, los de prueba.
  const produccion = process.env.VERCEL_ENV === "production";
  q = q.eq("leads.es_prueba", !produccion);
  if (leadId) q = q.eq("lead_id", leadId);
  if (!forzar) q = q.lte("proximo_intento_at", ahora);
  // Mientras el F esté apagado no se toma: así no ocupa los cupos de la bandeja.
  if (!MENSAJE_F_ACTIVO) q = q.neq("mensaje", "F");
  const { data: todos } = await q.returns<Mensaje[]>();
  const mensajes =(todos ?? []).filter((m) => Boolean(m.leads?.es_prueba) !== produccion); // doble seguro
  const resultado = { enviados: 0, pendientes: 0, fallidos: 0, conectado: true };
  if (!mensajes?.length) return resultado;

  if (!process.env.OPERFLOW_URL || !process.env.OPERFLOW_API_KEY) {
    await db.from("mensajes_operflow").update({ ultimo_error: SIN_CONEXION }).in("id", mensajes.map((m) => m.id));
    return { ...resultado, pendientes: mensajes.length, conectado: false };
  }

  const conA = new Set<string>();
  for (const m of mensajes) {
    // F (valor corregido) espera a que el contrato de Operflow lo incluya.
    if (m.mensaje === "F" && !MENSAJE_F_ACTIVO) {
      await db.from("mensajes_operflow").update({ ultimo_error: F_EN_ESPERA }).eq("id", m.id).eq("estado", "pendiente");
      resultado.pendientes++;
      continue;
    }
    // C y F solo cuando el proyecto ya existe en Operflow (A enviado).
    // E (archivar) también si el A se intentó alguna vez: pudo crearse allá aunque no supiéramos la respuesta.
    if (m.mensaje !== "A" && !conA.has(m.lead_id)) {
      const { data: a } = await db
        .from("mensajes_operflow")
        .select("id, estado, intentos, respuesta_http")
        .eq("lead_id", m.lead_id)
        .eq("mensaje", "A")
        .maybeSingle<{ id: number; estado: string; intentos: number; respuesta_http: number | null }>();
      const listo = a && (a.estado === "enviado" || (m.mensaje === "E" && (a.intentos > 0 || a.respuesta_http !== null)));
      if (!listo) {
        if (a?.estado === "cancelado") {
          // El proyecto nunca va a existir en Operflow (no aprobó antes de salir, o se eliminó): ya no sale.
          await db
            .from("mensajes_operflow")
            .update({ estado: "cancelado", ultimo_error: "El proyecto no está en Operflow; este mensaje ya no sale." })
            .eq("id", m.id)
            .eq("estado", "pendiente");
        } else {
          // Espera al A sin tapar la bandeja: se corre su turno (cuando el A salga, se vuelve a poner al día).
          await db
            .from("mensajes_operflow")
            .update({ proximo_intento_at: new Date(Date.now() + ESPERA_A_MIN * 60_000).toISOString() })
            .eq("id", m.id)
            .eq("estado", "pendiente");
        }
        resultado.pendientes++;
        continue;
      }
      if (a.estado === "enviado") conA.add(m.lead_id);
    }
    // Se "toma" el mensaje subiendo el contador de intentos solo si nadie lo cambió (operación atómica):
    // si otro proceso (botón, webhook o tarea diaria) ya lo tomó, este no lo envía.
    const { data: tomado } = await db
      .from("mensajes_operflow")
      .update({ intentos: m.intentos + 1, proximo_intento_at: new Date(Date.now() + 2 * 60_000).toISOString() })
      .eq("id", m.id)
      .eq("estado", "pendiente")
      .eq("intentos", m.intentos)
      .select("id");
    if (!tomado?.length) continue;

    const armado = await armar(m);
    if (!armado) {
      await db.from("mensajes_operflow").update({ estado: "fallido", ultimo_error: "No se encontraron los datos para enviar." }).eq("id", m.id);
      resultado.fallidos++;
      continue;
    }
    const { status, json } = await llamar(armado.ruta, armado.cuerpo);
    // Archivar un proyecto que Operflow no tiene (404) cuenta como hecho.
    const d = decidir(m.mensaje === "E" && status === 404 ? 200 : status, m.intentos, m.mensaje, motivoOperflow(json));
    // Solo se actualiza si sigue pendiente: si mientras tanto se canceló (datos borrados), no se pisa.
    const { data: actualizado } = await db
      .from("mensajes_operflow")
      .update({
        estado: d.estado,
        ultimo_error: d.error,
        // 0 = sin respuesta (se guarda igual: indica que el mensaje se intentó y pudo llegar).
        respuesta_http: status,
        enviado_at: d.estado === "enviado" ? new Date().toISOString() : null,
        proximo_intento_at: new Date(Date.now() + d.esperaMin * 60_000).toISOString(),
      })
      .eq("id", m.id)
      .eq("estado", "pendiente")
      .select("id");
    await registrarEvento({ direccion: "salida", mensaje: m.mensaje, estado_http: status, detalle: `lead ${m.lead_id.slice(0, 8)}` });
    if (!actualizado?.length) {
      // Se canceló durante el envío (no aprobó o datos borrados). Si el proyecto alcanzó a crearse en Operflow, se pide archivarlo.
      if (m.mensaje === "A" && d.estado === "enviado") {
        // Si ya había un E (pudo salir antes de que Operflow terminara de crear el proyecto y recibir 404),
        // se vuelve a poner pendiente para que salga otra vez, ahora que el proyecto sí existe.
        const { error: yaHabia } = await db.from("mensajes_operflow").insert({ lead_id: m.lead_id, mensaje: "E" });
        if (yaHabia) {
          await db
            .from("mensajes_operflow")
            .update({ estado: "pendiente", proximo_intento_at: new Date().toISOString(), ultimo_error: "Reenviar: el proyecto se creó después del primer archivo" })
            .eq("lead_id", m.lead_id)
            .eq("mensaje", "E");
        }
      }
      continue;
    }

    if (d.estado === "enviado") {
      resultado.enviados++;
      if (m.mensaje === "A") {
        conA.add(m.lead_id);
        const proyecto = typeof json.proyecto_id === "string" ? json.proyecto_id.slice(0, 120) : null;
        if (proyecto) await db.from("leads").update({ operflow_proyecto_id: proyecto }).eq("id", m.lead_id);
        // Los C y E que esperaban este A vuelven a la fila de una vez.
        await db
          .from("mensajes_operflow")
          .update({ proximo_intento_at: new Date().toISOString() })
          .eq("lead_id", m.lead_id)
          .eq("estado", "pendiente")
          .neq("mensaje", "A");
      }
      let detalle =
        m.mensaje === "A" ? "Proyecto enviado a Operflow" : m.mensaje === "C" ? "Pago informado a Operflow" : m.mensaje === "G"
            ? "Operflow recibió el cambio de asesor"
            : "Operflow recibió el valor corregido a mano";
      if (m.mensaje === "E") {
        // Contrato O6/O7: E archiva en la biblioteca y devuelve el enlace al render (90 días).
        const render = enlaceRender(json.url_render);
        if (render) {
          // El contrato dice que el enlace dura 90 días (la respuesta no trae la fecha).
          const vence = new Date(Date.now() + 90 * 24 * 3600_000).toISOString();
          await db.from("leads").update({ operflow_url_render: render, operflow_render_vence_en: vence }).eq("id", m.lead_id);
        }
        detalle =
          status === 404
            ? "Operflow no tenía el proyecto para archivarlo (404)"
            : json.archivado === false
              ? "Operflow no archivó el proyecto: ya estaba terminado o cancelado"
              : `Operflow archivó el proyecto en la biblioteca${render ? "; ya está el enlace al render para enviarlo al cliente" : " (sin render)"}`;
      }
      await db.from("actividades").insert({ lead_id: m.lead_id, autor_id: null, tipo: "operflow", detalle });
    } else if (d.estado === "cancelado") {
      resultado.fallidos++;
      // 410: el proyecto se eliminó en Operflow. Nada más de este lead tiene a dónde llegar.
      await db
        .from("mensajes_operflow")
        .update({ estado: "cancelado", ultimo_error: YA_NO_EXISTE })
        .eq("lead_id", m.lead_id)
        .in("estado", ["pendiente", "fallido"]);
      await db.from("actividades").insert({ lead_id: m.lead_id, autor_id: null, tipo: "operflow", detalle: YA_NO_EXISTE });
      // Contrato v0.4: con 410 se avisa a gerencia (debe borrar también los datos del lead en la web).
      await avisarGerenciaOperflow({ alertas: ["ya_no_existe"], leadId: m.lead_id }).catch(() => undefined);
    } else if (d.estado === "fallido") {
      resultado.fallidos++;
    } else {
      resultado.pendientes++;
    }
  }
  return resultado;
}
