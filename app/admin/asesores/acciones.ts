"use server";

/**
 * W8 · Equipo de la web: gerencia invita asesores y los activa o desactiva.
 * La invitación crea el usuario en Supabase Auth (llave del sistema, solo servidor) y su perfil
 * (como la persona con sesión: RLS deja solo a gerencia). El correo con el enlace para poner la
 * contraseña lo manda la web por Resend. Nadie con sesión puede cambiar su propio estado.
 */
import { revalidatePath } from "next/cache";
import { rolActual } from "@/lib/sesion";
import { clienteSistema, clienteUsuario } from "@/lib/supabase/servidor";
import { enviarInvitacionAsesor } from "@/lib/email-notifications";
import { urlDelSitio } from "@/lib/pagos/preferencia";
import { UUID } from "@/lib/leads";

export type Resultado = { ok: true; aviso?: string } | { ok: false; error: string };

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function gerencia() {
  if ((await rolActual()) !== "gerencia") return null;
  const supabase = await clienteUsuario();
  const { data } = await supabase.auth.getUser();
  return data.user ? { supabase, uid: data.user.id } : null;
}

/** Enlace de un solo uso para poner la contraseña (invitación nueva o reenvío). */
async function enlaceClave(email: string, tipo: "invite" | "recovery", nombre?: string) {
  const { data, error } = await clienteSistema().auth.admin.generateLink(
    tipo === "invite" ? { type: "invite", email, options: { data: { nombre } } } : { type: "recovery", email },
  );
  const hash = data?.properties?.hashed_token;
  if (error || !hash || !data.user) return null;
  return { userId: data.user.id, enlace: `${urlDelSitio()}/admin/clave?token_hash=${encodeURIComponent(hash)}&type=${tipo}` };
}

export async function invitarAsesor(nombreCrudo: string, emailCrudo: string): Promise<Resultado> {
  const s = await gerencia();
  if (!s) return { ok: false, error: "Solo gerencia invita asesores." };
  const nombre = typeof nombreCrudo === "string" ? nombreCrudo.trim() : "";
  const email = typeof emailCrudo === "string" ? emailCrudo.trim().toLowerCase() : "";
  if (nombre.length < 2 || nombre.length > 120) return { ok: false, error: "Escribe el nombre (2 a 120 caracteres)." };
  if (!CORREO.test(email) || email.length > 200) return { ok: false, error: "Escribe un correo válido." };

  const { data: existe } = await s.supabase.from("perfiles").select("id").eq("email", email).maybeSingle();
  if (existe) return { ok: false, error: "Ese correo ya está en el equipo." };

  const link = await enlaceClave(email, "invite", nombre);
  if (!link) return { ok: false, error: "No se pudo crear el usuario. Puede que ese correo ya exista en Supabase; revísalo." };
  // El perfil lo crea gerencia con su sesión: la base (RLS) solo se lo permite a gerencia.
  const { error } = await s.supabase.from("perfiles").insert({ id: link.userId, rol: "asesor", nombre, email, activo: true });
  if (error) {
    await clienteSistema().auth.admin.deleteUser(link.userId).catch(() => undefined);
    return { ok: false, error: "No se pudo guardar el asesor. Intenta de nuevo." };
  }
  const enviado = await enviarInvitacionAsesor({ email, nombre, enlace: link.enlace }).catch(() => false);
  revalidatePath("/admin/asesores");
  return enviado ? { ok: true } : { ok: true, aviso: "El asesor quedó creado, pero no salió el correo. Usa \"Reenviar invitación\"." };
}

export async function reenviarInvitacion(perfilId: string): Promise<Resultado> {
  const s = await gerencia();
  if (!s) return { ok: false, error: "Solo gerencia reenvía invitaciones." };
  if (typeof perfilId !== "string" || !UUID.test(perfilId)) return { ok: false, error: "No encontramos ese asesor." };
  const { data: p } = await s.supabase.from("perfiles").select("nombre, email, rol, activo").eq("id", perfilId).maybeSingle();
  if (!p || p.rol !== "asesor" || !p.activo) return { ok: false, error: "Solo se reenvía a asesores activos." };
  const link = await enlaceClave(p.email, "recovery");
  if (!link) return { ok: false, error: "No se pudo crear el enlace. Intenta de nuevo." };
  const enviado = await enviarInvitacionAsesor({ email: p.email, nombre: p.nombre, enlace: link.enlace }).catch(() => false);
  return enviado ? { ok: true } : { ok: false, error: "No salió el correo (revisa la configuración de Resend)." };
}

export async function cambiarActivo(perfilId: string, activo: boolean): Promise<Resultado> {
  const s = await gerencia();
  if (!s) return { ok: false, error: "Solo gerencia cambia el equipo." };
  if (typeof perfilId !== "string" || !UUID.test(perfilId) || typeof activo !== "boolean") return { ok: false, error: "No encontramos ese asesor." };
  if (perfilId === s.uid) return { ok: false, error: "No puedes desactivarte a ti mismo." };
  // Solo asesores: gerencia no se desactiva entre sí desde aquí.
  const { data, error } = await s.supabase.from("perfiles").update({ activo }).eq("id", perfilId).eq("rol", "asesor").select("id");
  if (error || !data?.length) return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  revalidatePath("/admin/asesores");
  return { ok: true };
}
