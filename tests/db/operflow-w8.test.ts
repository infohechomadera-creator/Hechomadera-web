/**
 * W8 · Contrato de Operflow O7/O7b en la base (avisos B nuevos, "No aprobó" sin borrar, mensaje F).
 * "Sistema" = el servidor con la llave secreta (sin usuario). Cada prueba se deshace al terminar.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { IDS, como, crearBase, sembrarPersonas } from "./entorno";

let db: PGlite;
const sistema = { tipo: "sistema" } as const;
type Tx = Transaction;
type R = { ok: boolean; alertas?: string[]; cliente?: string | null; cerrar_cobros?: boolean; viejo?: boolean; repetido?: boolean };

const uno = async <T>(tx: Tx, sql: string, params: unknown[] = []) => (await tx.query<T>(sql, params)).rows[0];
const contar = async (tx: Tx, sql: string, params: unknown[] = []) =>
  Number((await uno<{ n: number }>(tx, `select count(*)::int as n from (${sql}) t`, params)).n);

let n = 0;
/** Aviso B con huella única (cada llamada es un aviso distinto). */
const aviso = (tx: Tx, evento: string, datos: Record<string, unknown> | null = null, extra: { etapa?: string; estado?: string; fecha?: string } = {}) =>
  uno<{ r: R }>(
    tx,
    "select public.registrar_aviso_operflow($1, $2, $3, 'p-w8', $4, $5, coalesce($6::timestamptz, now()), $7::jsonb) as r",
    [(++n).toString(16).padStart(64, "0"), IDS.leadA, evento, extra.etapa ?? null, extra.estado ?? null, extra.fecha ?? null, datos ? JSON.stringify(datos) : null],
  ).then((x) => x.r);

const lead = <T>(tx: Tx, cols: string) => uno<T>(tx, `select ${cols} from public.leads where id = $1`, [IDS.leadA]);

async function pagar(tx: Tx, tipo: string, mp: number, monto: number) {
  await tx.query("insert into public.ordenes (id, tipo, lead_id, total_cop) values ($1, $2, $3, $4)", [`ord_w8x${String(mp).padStart(4, "0")}`, tipo, IDS.leadA, monto]);
  return uno<{ r: Record<string, unknown> }>(
    tx, "select public.registrar_pago($1, $2, 'approved', $3, 'COP', 'visa', 'accredited', now(), false, 0) as r", [`ord_w8x${String(mp).padStart(4, "0")}`, mp, monto],
  ).then((x) => x.r);
}
/** Diseño pagado y el A ya enviado a Operflow. */
async function conProyecto(tx: Tx, mp: number) {
  await pagar(tx, "diseno", mp, 300000);
  await tx.query("update public.mensajes_operflow set estado = 'enviado' where lead_id = $1 and mensaje = 'A'", [IDS.leadA]);
}

beforeAll(async () => {
  db = await crearBase();
  await sembrarPersonas(db);
  // Precios de ejemplo (diseño 300.000, anticipo 35%).
  await db.exec(readFileSync(join(process.cwd(), "supabase", "semillas", "precios_ejemplo.sql"), "utf8"));
}, 60_000);

describe("propuesta y ajuste de medidas (O7)", () => {
  it("propuesta_lista guarda render, anticipo y vencimiento, y pide avisar al cliente", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 1);
      const r = await aviso(tx, "propuesta_lista", {
        valor_final: 20_000_000, anticipo: 6_700_000, anticipo_pct: 35, url_propuesta: "https://operflow.test/p/1",
        url_render: "https://operflow.test/r/1", render_vence_en: "2027-02-28T00:00:00Z", vence_en: "2026-12-15T00:00:00Z",
      });
      expect(r).toMatchObject({ ok: true, alertas: [], cliente: "propuesta", cerrar_cobros: false });
      const l = await lead<Record<string, unknown>>(tx, "estado, valor_final::int as v, operflow_anticipo::int as a, operflow_url_render as render, operflow_estado");
      expect(l).toEqual({ estado: "propuesta_enviada", v: 20_000_000, a: 6_700_000, render: "https://operflow.test/r/1", operflow_estado: "en_curso" });
    });
  });

  it("si el anticipo de Operflow no coincide con el de la web, se cobra el de la web y se avisa", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 2);
      const r = await aviso(tx, "propuesta_lista", { valor_final: 20_000_000, anticipo: 6_000_000 });
      expect(r.alertas).toEqual(["anticipo_distinto"]);
      expect(r.cliente).toBe("propuesta");
      expect(await uno(tx, "select public.monto_esperado($1, 'anticipo')::int as m", [IDS.leadA])).toEqual({ m: 6_700_000 });
    });
  });

  it("valor_ajustado NO habilita el saldo; valor_aceptado sí", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 3);
      await aviso(tx, "propuesta_lista", { valor_final: 20_000_000 });
      await pagar(tx, "anticipo", 4, 6_700_000);
      const ajuste = await aviso(tx, "valor_ajustado", {
        ajuste_id: "aj-1", url_ajuste: "https://operflow.test/a/1", valor_anterior: 20_000_000, valor_final: 22_000_000,
        pagado: 7_000_000, saldo: 15_000_000, vence_en: "2026-12-20T00:00:00Z",
      }, { estado: "por_responder" });
      expect(ajuste).toMatchObject({ ok: true, cliente: "ajuste" });
      expect(await lead(tx, "valor_final_medido, operflow_ajuste_estado, operflow_valor_ajustado::int as va")).toEqual({
        valor_final_medido: null, operflow_ajuste_estado: "por_responder", va: 22_000_000,
      });
      expect(await uno(tx, "select public.monto_esperado($1, 'saldo') as m", [IDS.leadA])).toEqual({ m: null });

      const aceptado = await aviso(tx, "valor_aceptado", { ajuste_id: "aj-1", valor_final: 22_000_000, pagado: 7_000_000, saldo: 15_000_000 });
      expect(aceptado).toMatchObject({ ok: true, alertas: [], cliente: "saldo_listo" });
      expect(await lead(tx, "valor_final_medido::int as m, operflow_ajuste_estado, operflow_url_ajuste")).toEqual({
        m: 22_000_000, operflow_ajuste_estado: "aceptado", operflow_url_ajuste: null,
      });
      expect(await uno(tx, "select public.monto_esperado($1, 'saldo')::int as m", [IDS.leadA])).toEqual({ m: 15_000_000 });
    });
  });

  it("valor_aceptado con un saldo distinto al de la web avisa a gerencia", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 5);
      await aviso(tx, "propuesta_lista", { valor_final: 20_000_000 });
      await pagar(tx, "anticipo", 6, 6_700_000);
      const r = await aviso(tx, "valor_aceptado", { valor_final: 22_000_000, saldo: 14_000_000 });
      expect(r.alertas).toEqual(["saldo_distinto"]);
    });
  });

  it("valor_aceptado antes del anticipo no cambia nada y pide revisar", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 7);
      const r = await aviso(tx, "valor_aceptado", { valor_final: 22_000_000 });
      expect(r.alertas).toEqual(["revisar_aviso"]);
      expect(await lead(tx, "valor_final_medido")).toEqual({ valor_final_medido: null });
    });
  });
});

describe("etapas, cancelación, archivo y reactivación", () => {
  it("etapa_cambiada guarda clave, orden y estado de la etapa; operflow_estado queda 'en_curso'", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 10);
      await aviso(tx, "etapa_cambiada", { etapa_clave: "contrato", orden: 6 }, { etapa: "Contrato", estado: "en_curso" });
      expect(await lead(tx, "operflow_etapa, operflow_etapa_clave, operflow_etapa_orden, operflow_etapa_estado, operflow_estado")).toEqual({
        operflow_etapa: "Contrato", operflow_etapa_clave: "contrato", operflow_etapa_orden: 6, operflow_etapa_estado: "en_curso", operflow_estado: "en_curso",
      });
    });
  });

  it("cancelado bloquea cobros y avisa la devolución; reactivado reabre y avisa", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 11);
      await aviso(tx, "propuesta_lista", { valor_final: 20_000_000 });
      const c = await aviso(tx, "cancelado", { pagado: 300000 });
      expect(c).toMatchObject({ alertas: ["devolucion_pendiente"], cerrar_cobros: true });
      // Con el proyecto cancelado, una etapa no cambia nada y un pago no cuenta.
      await aviso(tx, "etapa_cambiada", null, { etapa: "Producción", estado: "en_curso" });
      expect(await lead(tx, "operflow_estado, operflow_etapa")).toEqual({ operflow_estado: "cancelado", operflow_etapa: null });
      expect(await pagar(tx, "anticipo", 12, 6_700_000)).toMatchObject({ alerta: "cerrado" });

      const re = await aviso(tx, "reactivado", { antes: "cancelado" });
      expect(re.alertas).toEqual(["reactivado"]);
      expect(await lead(tx, "operflow_estado, estado")).toEqual({ operflow_estado: "en_curso", estado: "propuesta_enviada" });
    });
  });

  it("no_aprobado desde Operflow pasa el lead a 'No aprobó' sin borrar; reactivado lo devuelve", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 13);
      await aviso(tx, "propuesta_lista", { valor_final: 20_000_000 });
      const r = await aviso(tx, "no_aprobado", { desde: "app", url_render: "https://operflow.test/r/9", render_vence_en: "2027-03-01T00:00:00Z" });
      expect(r).toMatchObject({ ok: true, alertas: [], cerrar_cobros: true });
      expect(await lead(tx, "estado, operflow_estado, operflow_url_render")).toEqual({
        estado: "no_aprobo", operflow_estado: "no_aprobado", operflow_url_render: "https://operflow.test/r/9",
      });
      expect((await uno<{ nombre: string }>(tx, "select nombre from public.clientes where id = $1", [IDS.clienteA])).nombre).not.toBe("Cliente borrado");
      // Un render nuevo del archivo (E repetido) sí se guarda.
      await aviso(tx, "no_aprobado", { desde: "web", url_render: "https://operflow.test/r/10" });
      expect(await lead(tx, "operflow_url_render")).toEqual({ operflow_url_render: "https://operflow.test/r/10" });

      await aviso(tx, "reactivado", { antes: "no_aprobado" });
      expect(await lead(tx, "estado, operflow_estado, operflow_url_render")).toEqual({
        estado: "propuesta_enviada", operflow_estado: "en_curso", operflow_url_render: null,
      });
    });
  });

  it("entregado es final", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 14);
      await aviso(tx, "entregado");
      await aviso(tx, "reactivado", { antes: "entregado" });
      await aviso(tx, "cancelado");
      expect(await lead(tx, "operflow_estado")).toEqual({ operflow_estado: "entregado" });
    });
  });
});

describe("permisos de las columnas nuevas y valores a mano (mensaje F)", () => {
  it("nadie con sesión cambia las columnas de Operflow, ni gerencia", async () => {
    for (const id of [IDS.gerencia, IDS.asesorA]) {
      await expect(
        como(db, { tipo: "usuario", id }, (tx) =>
          tx.query("update public.leads set operflow_url_render = 'https://x.test/r' where id = $1", [IDS.leadA])),
      ).rejects.toThrow(/solo el sistema/);
    }
  });

  it("operflow_estado solo acepta estados del proyecto", async () => {
    await como(db, sistema, async (tx) => {
      await expect(tx.query("update public.leads set operflow_estado = 'lista' where id = $1", [IDS.leadA])).rejects.toThrow(/leads_operflow_estado_valido/);
    });
  });

  it("gerencia corrige el valor a mano: con el proyecto en Operflow deja el mensaje F con su motivo", async () => {
    await como(db, sistema, async (tx) => {
      await pagar(tx, "diseno", 20, 300000);
      // Sin el A enviado no hay F.
      await tx.query("select public.poner_valor_final($1, 20000000, false, $2, 'Precio acordado')", [IDS.leadA, IDS.gerencia]);
      expect(await contar(tx, "select 1 from public.mensajes_operflow where mensaje = 'F'")).toBe(0);
      await tx.query("update public.mensajes_operflow set estado = 'enviado' where lead_id = $1 and mensaje = 'A'", [IDS.leadA]);
      const asesor = await uno<{ r: R }>(tx, "select public.poner_valor_final($1, 21000000, false, $2, 'x') as r", [IDS.leadA, IDS.asesorA]);
      expect(asesor.r.ok).toBe(false);
      await tx.query("select public.poner_valor_final($1, 21000000, false, $2, 'Descuento por pronto pago')", [IDS.leadA, IDS.gerencia]);
      const f = await uno<{ estado: string; cuerpo: Record<string, unknown> }>(tx, "select estado, cuerpo from public.mensajes_operflow where mensaje = 'F'");
      expect(f.estado).toBe("pendiente");
      expect(f.cuerpo).toMatchObject({ tipo: "final", valor: 21_000_000, moneda: "COP", motivo: "Descuento por pronto pago" });
    });
  });

  it("'no aprobó' cancela un F pendiente; un lead cerrado no acepta valores a mano", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 21);
      await tx.query("select public.poner_valor_final($1, 20000000, false, $2, 'Ajuste')", [IDS.leadA, IDS.gerencia]);
      await tx.query("select public.marcar_no_aprobo($1, $2)", [IDS.leadA, IDS.asesorA]);
      expect(await uno(tx, "select estado from public.mensajes_operflow where mensaje = 'F'")).toEqual({ estado: "cancelado" });
      const r = await uno<{ r: { motivo: string } }>(tx, "select public.poner_valor_final($1, 21000000, false, $2, 'x') as r", [IDS.leadA, IDS.gerencia]);
      expect(r.r.motivo).toBe("estado");
    });
  });
});

describe("W8 · arreglos del validador en la base", () => {
  it("un valor_ajustado nuevo por responder apaga el saldo ya habilitado y pide cerrar cobros", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 30);
      await aviso(tx, "propuesta_lista", { valor_final: 20_000_000 });
      await pagar(tx, "anticipo", 31, 6_700_000);
      await aviso(tx, "valor_aceptado", { valor_final: 22_000_000 });
      expect(await uno(tx, "select public.monto_esperado($1, 'saldo')::int as m", [IDS.leadA])).toEqual({ m: 15_000_000 });
      const r = await aviso(tx, "valor_ajustado", { ajuste_id: "aj-2", url_ajuste: "https://operflow.test/a/2", valor_final: 23_000_000 }, { estado: "por_responder" });
      expect(r).toMatchObject({ cerrar_cobros: true, cliente: "ajuste" });
      expect(await lead(tx, "valor_final_medido")).toEqual({ valor_final_medido: null });
    });
  });

  it("'No aprobó' de un cliente con la autorización anterior a 2026-11-30-v1 avisa (y queda en el historial)", async () => {
    await como(db, sistema, async (tx) => {
      await tx.query("update public.clientes set autorizacion_version = '2026-11-24-v1' where id = $1", [IDS.clienteA]);
      await pagar(tx, "diseno", 32, 300000);
      const r = await uno<{ r: R }>(tx, "select public.marcar_no_aprobo($1, $2) as r", [IDS.leadA, IDS.asesorA]);
      expect(r.r).toEqual({ ok: true, alertas: ["autorizacion_vieja"] });
      expect(await contar(tx, "select 1 from public.actividades where detalle like 'Ojo: este cliente aceptó una autorización anterior%'")).toBe(1);
    });
  });

  it("con sesión nadie ejecuta las funciones nuevas (solo el servidor)", async () => {
    const llamadas = [
      `select public.marcar_no_aprobo('${IDS.leadA}', '${IDS.gerencia}')`,
      `select public.poner_valor_final('${IDS.leadA}', 20000000, false, '${IDS.gerencia}', 'x')`,
      `select public.registrar_aviso_operflow('${"f".repeat(64)}', '${IDS.leadA}', 'entregado', null, null, null, now(), null)`,
      `select public.autorizacion_vieja('${IDS.leadA}')`,
    ];
    for (const quien of [{ tipo: "publico" } as const, { tipo: "usuario", id: IDS.asesorA } as const, { tipo: "usuario", id: IDS.gerencia } as const]) {
      for (const sql of llamadas) await expect(como(db, quien, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
    }
  });
});

describe("medidas antes de diseñar (contrato v0.4, 2026-12-10)", () => {
  const calidad = (tx: Tx, estado = "terminada", fecha?: string) =>
    aviso(tx, "etapa_cambiada", { etapa_clave: "calidad", orden: 13 }, { etapa: "Control de calidad", estado, fecha });
  const saldo = async (tx: Tx) => (await uno<{ m: string | null }>(tx, "select public.monto_esperado($1, 'saldo') as m", [IDS.leadA])).m;
  async function conAnticipo(tx: Tx, mp: number) {
    await conProyecto(tx, mp);
    await aviso(tx, "propuesta_lista", { valor_final: 20_000_000 });
    await pagar(tx, "anticipo", mp + 1, 6_700_000);
  }

  it("el saldo se habilita al terminar calidad, con el valor de la propuesta", async () => {
    await como(db, sistema, async (tx) => {
      await conAnticipo(tx, 60);
      expect(await saldo(tx)).toBeNull();
      expect(await calidad(tx, "en_curso")).toMatchObject({ cliente: null });
      expect(await saldo(tx)).toBeNull();
      expect(await calidad(tx)).toMatchObject({ ok: true, alertas: [], cliente: "saldo_listo" });
      expect(Number(await saldo(tx))).toBe(13_000_000);
      // Reabrir y volver a terminar calidad no avisa otra vez ni quita el saldo.
      expect(await calidad(tx, "en_curso")).toMatchObject({ cliente: null });
      expect(await calidad(tx)).toMatchObject({ cliente: null });
      expect(Number(await saldo(tx))).toBe(13_000_000);
      expect(await pagar(tx, "saldo", 62, 13_000_000)).toMatchObject({ ok: true });
      expect(await lead(tx, "pago_estado")).toEqual({ pago_estado: "saldo" });
    });
  });

  it("un pago de saldo antes de calidad no cuenta", async () => {
    await como(db, sistema, async (tx) => {
      await conAnticipo(tx, 63);
      await pagar(tx, "saldo", 65, 13_000_000);
      expect(await lead(tx, "pago_estado")).toEqual({ pago_estado: "anticipo" });
    });
  });

  it("antes del anticipo (avisa a gerencia), o con el proyecto cancelado, calidad no habilita nada", async () => {
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 66);
      expect(await calidad(tx)).toMatchObject({ alertas: ["revisar_aviso"], cliente: null });
      expect(await lead(tx, "saldo_habilitado_at")).toEqual({ saldo_habilitado_at: null });
    });
    await como(db, sistema, async (tx) => {
      await conAnticipo(tx, 67);
      await aviso(tx, "cancelado", {});
      expect(await calidad(tx)).toMatchObject({ cliente: null });
      expect(await calidad(tx, "terminada", "2020-01-01T00:00:00Z")).toMatchObject({ viejo: true });
      expect(await lead(tx, "saldo_habilitado_at")).toEqual({ saldo_habilitado_at: null });
    });
  });

  it("si el aviso de calidad llega tarde (después de uno más nuevo), igual habilita el saldo", async () => {
    await como(db, sistema, async (tx) => {
      await conAnticipo(tx, 69);
      await aviso(tx, "etapa_cambiada", { etapa_clave: "despacho", orden: 14 }, { etapa: "Despacho", estado: "en_curso", fecha: "2099-01-02T00:00:00Z" });
      expect(await calidad(tx, "terminada", "2099-01-01T00:00:00Z")).toMatchObject({ viejo: false, cliente: "saldo_listo" });
      expect(await lead(tx, "operflow_etapa")).toEqual({ operflow_etapa: "Despacho" });
      expect(Number(await saldo(tx))).toBe(13_000_000);
    });
  });

  it("orden viejo: con el valor con medidas sin responder, calidad no habilita y avisa a gerencia", async () => {
    await como(db, sistema, async (tx) => {
      await conAnticipo(tx, 71);
      await aviso(tx, "valor_ajustado", { ajuste_id: "aj-9", url_ajuste: "https://operflow.test/a/9", valor_final: 22_000_000 }, { estado: "por_responder" });
      expect(await calidad(tx)).toMatchObject({ alertas: ["revisar_aviso"], cliente: null });
      expect(await saldo(tx)).toBeNull();
    });
  });

  it("orden viejo: si gerencia pone el valor a mano, deja de esperar al cliente y el saldo se puede cobrar", async () => {
    await como(db, sistema, async (tx) => {
      await conAnticipo(tx, 77);
      await aviso(tx, "valor_ajustado", { ajuste_id: "aj-10", url_ajuste: "https://operflow.test/a/10", valor_final: 22_000_000 }, { estado: "por_responder" });
      await tx.query("select public.poner_valor_final($1, 21500000, true, $2, 'acordado por teléfono')", [IDS.leadA, IDS.gerencia]);
      expect(await lead(tx, "operflow_ajuste_estado, operflow_url_ajuste")).toEqual({ operflow_ajuste_estado: "aceptado", operflow_url_ajuste: null });
      expect(await saldo(tx)).toBeNull();
      expect(await calidad(tx)).toMatchObject({ alertas: [], cliente: "saldo_listo" });
      expect(Number(await saldo(tx))).toBe(14_500_000);
    });
  });

  it("gerencia habilita a mano; el asesor no, ni antes del anticipo", async () => {
    const habilitar = (tx: Tx, autor: string) => uno<{ r: R & { motivo?: string } }>(tx, "select public.habilitar_saldo($1, $2) as r", [IDS.leadA, autor]).then((x) => x.r);
    await como(db, sistema, async (tx) => {
      await conProyecto(tx, 73);
      expect(await habilitar(tx, IDS.gerencia)).toMatchObject({ ok: false, motivo: "estado" });
      await aviso(tx, "propuesta_lista", { valor_final: 20_000_000 });
      await pagar(tx, "anticipo", 74, 6_700_000);
      expect(await habilitar(tx, IDS.asesorA)).toMatchObject({ ok: false, motivo: "no_autorizado" });
      expect(await habilitar(tx, IDS.gerencia)).toMatchObject({ ok: true });
      expect(Number(await saldo(tx))).toBe(13_000_000);
    });
  });

  it("la corrección de gerencia cambia el saldo, pero no lo habilita", async () => {
    await como(db, sistema, async (tx) => {
      await conAnticipo(tx, 75);
      await tx.query("select public.poner_valor_final($1, 21000000, true, $2, 'acordado con el cliente')", [IDS.leadA, IDS.gerencia]);
      expect(await saldo(tx)).toBeNull();
      await calidad(tx);
      expect(Number(await saldo(tx))).toBe(14_000_000);
    });
  });

  it("nadie con sesión cambia saldo_habilitado_at ni llama las funciones del saldo", async () => {
    for (const id of [IDS.gerencia, IDS.asesorA]) {
      await expect(
        como(db, { tipo: "usuario", id }, (tx) => tx.query("update public.leads set saldo_habilitado_at = now() where id = $1", [IDS.leadA])),
      ).rejects.toThrow(/lo cambia solo el sistema/);
      for (const sql of [`select public.habilitar_saldo('${IDS.leadA}', '${id}')`, `select public.saldo_por_calidad('${IDS.leadA}')`]) {
        await expect(como(db, { tipo: "usuario", id }, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
      }
    }
  });
});
