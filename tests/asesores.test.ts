/** W8 · Invitar asesores: solo gerencia, el perfil se crea con la sesión de gerencia (RLS) y nadie se desactiva a sí mismo. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { decidirAcceso } from "@/lib/acceso";

const UID = "00000000-0000-4000-a000-00000000000a";
const NUEVO = "00000000-0000-4000-a000-0000000000bb";
const e = vi.hoisted(() => ({
  rol: "gerencia" as string | null,
  existe: false,
  insertError: null as unknown,
  inserts: [] as unknown[],
  updates: [] as unknown[],
  borrados: [] as string[],
  correos: [] as { email: string; enlace: string }[],
  linkOk: true,
}));

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/sesion", () => ({ rolActual: async () => e.rol }));
vi.mock("@/lib/pagos/preferencia", () => ({ urlDelSitio: () => "https://web.test" }));
vi.mock("@/lib/email-notifications", () => ({
  enviarInvitacionAsesor: async (x: { email: string; enlace: string }) => (e.correos.push(x), true),
}));
vi.mock("@/lib/supabase/servidor", () => ({
  clienteUsuario: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: UID } } }) },
    from: () => {
      const q: Record<string, unknown> = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({ data: e.existe ? { id: "x", nombre: "Ana", email: "ana@x.co", rol: "asesor", activo: true } : null }),
        insert: async (f: unknown) => (e.inserts.push(f), { error: e.insertError }),
        update: (f: unknown) => (e.updates.push(f), { eq: () => ({ eq: () => ({ select: async () => ({ data: [{ id: "x" }], error: null }) }) }) }),
      };
      return q;
    },
  }),
  clienteSistema: () => ({
    auth: {
      admin: {
        generateLink: async () =>
          e.linkOk ? { data: { user: { id: NUEVO }, properties: { hashed_token: "abc123" } }, error: null } : { data: null, error: { message: "existe" } },
        deleteUser: async (id: string) => (e.borrados.push(id), { error: null }),
      },
    },
  }),
}));

import { cambiarActivo, invitarAsesor, reenviarInvitacion } from "@/app/admin/asesores/acciones";

beforeEach(() => {
  e.rol = "gerencia";
  e.existe = false;
  e.insertError = null;
  e.inserts.length = 0;
  e.updates.length = 0;
  e.borrados.length = 0;
  e.correos.length = 0;
  e.linkOk = true;
});

describe("acceso", () => {
  it("la página para crear la contraseña es pública; la de asesores es solo de gerencia", () => {
    expect(decidirAcceso("/admin/clave", null)).toBe("permitir");
    expect(decidirAcceso("/admin/asesores", "asesor")).toBe("sin_permiso");
    expect(decidirAcceso("/admin/asesores", "gerencia")).toBe("permitir");
  });
});

describe("invitarAsesor", () => {
  it("un asesor no puede invitar, ni reenviar, ni desactivar", async () => {
    e.rol = "asesor";
    expect(await invitarAsesor("Ana", "ana@x.co")).toMatchObject({ ok: false });
    expect(await reenviarInvitacion(NUEVO)).toMatchObject({ ok: false });
    expect(await cambiarActivo(NUEVO, false)).toMatchObject({ ok: false });
    expect(e.inserts.length + e.updates.length + e.correos.length).toBe(0);
  });

  it("gerencia: crea el perfil de asesor y manda el enlace para poner la contraseña", async () => {
    expect(await invitarAsesor("  Ana Gómez ", " ANA@X.CO ")).toEqual({ ok: true });
    expect(e.inserts[0]).toEqual({ id: NUEVO, rol: "asesor", nombre: "Ana Gómez", email: "ana@x.co", activo: true });
    expect(e.correos[0]).toEqual({ email: "ana@x.co", nombre: "Ana Gómez", enlace: "https://web.test/admin/clave?token_hash=abc123&type=invite" });
  });

  it("datos malos o correo repetido: no crea nada", async () => {
    expect(await invitarAsesor("A", "ana@x.co")).toMatchObject({ ok: false });
    expect(await invitarAsesor("Ana", "sin-arroba")).toMatchObject({ ok: false });
    e.existe = true;
    expect(await invitarAsesor("Ana", "ana@x.co")).toMatchObject({ ok: false, error: "Ese correo ya está en el equipo." });
    expect(e.inserts).toHaveLength(0);
  });

  it("si la base no deja guardar el perfil, se borra el usuario recién creado", async () => {
    e.insertError = { code: "42501" };
    expect(await invitarAsesor("Ana", "ana@x.co")).toMatchObject({ ok: false });
    expect(e.borrados).toEqual([NUEVO]);
    expect(e.correos).toHaveLength(0);
  });
});

describe("cambiarActivo", () => {
  it("nadie se desactiva a sí mismo; gerencia sí desactiva a un asesor", async () => {
    expect(await cambiarActivo(UID, false)).toMatchObject({ ok: false });
    expect(await cambiarActivo(NUEVO, false)).toEqual({ ok: true });
    expect(e.updates).toEqual([{ activo: false }]);
  });
});
