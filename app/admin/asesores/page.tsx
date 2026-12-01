import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { rolActual } from "@/lib/sesion";
import { clienteUsuario } from "@/lib/supabase/servidor";
import { PanelAsesores, type FilaAsesor } from "@/components/admin/PanelAsesores";

export const metadata: Metadata = { title: "Asesores", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** W8 · Equipo: gerencia invita asesores y los activa o desactiva. */
export default async function AsesoresPage() {
  // Segunda barrera además del middleware.
  if ((await rolActual()) !== "gerencia") notFound();
  const supabase = await clienteUsuario();
  const { data } = await supabase
    .from("perfiles")
    .select("id, nombre, email, rol, activo")
    .order("rol")
    .order("nombre")
    .returns<FilaAsesor[]>();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 md:px-6 md:py-14">
      <h1 className="font-display text-3xl font-semibold text-ink">Asesores</h1>
      <p className="mt-2 text-sm text-ink-muted">
        Invita a un asesor con su correo: le llega un enlace para crear su contraseña. Un asesor desactivado ya no entra al panel.
      </p>
      <PanelAsesores equipo={data ?? []} />
    </div>
  );
}
