"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cambiarActivo, invitarAsesor, reenviarInvitacion, type Resultado } from "@/app/admin/asesores/acciones";

export type FilaAsesor = { id: string; nombre: string; email: string; rol: "gerencia" | "asesor"; activo: boolean };

const campo = "w-full border border-neutral-300 bg-paper px-3 py-2.5 text-sm text-ink outline-none focus:border-ink disabled:opacity-50";
const rotulo = "block text-xs font-semibold uppercase tracking-wider text-ink-muted";
const boton =
  "border border-ink bg-ink px-4 py-2.5 text-sm font-medium text-paper hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50";
const botonSuave = "border border-neutral-300 px-3 py-2 text-xs text-ink hover:border-ink disabled:opacity-50";

export function PanelAsesores({ equipo }: { equipo: FilaAsesor[] }) {
  const router = useRouter();
  const [guardando, iniciar] = useTransition();
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  function hacer(accion: () => Promise<Resultado>, exito: string, despues?: () => void) {
    setMensaje(null);
    iniciar(async () => {
      const r = await accion();
      setMensaje(r.ok ? { ok: true, texto: r.aviso ?? exito } : { ok: false, texto: r.error });
      if (r.ok) despues?.();
      router.refresh();
    });
  }

  return (
    <>
      <form
        className="mt-8 grid gap-3 border border-neutral-200 bg-white p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          hacer(() => invitarAsesor(nombre, email), "Invitación enviada.", () => {
            setNombre("");
            setEmail("");
          });
        }}
      >
        <label className={rotulo}>
          Nombre
          <input className={`mt-2 ${campo}`} value={nombre} maxLength={120} disabled={guardando} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <label className={rotulo}>
          Correo
          <input type="email" className={`mt-2 ${campo}`} value={email} maxLength={200} disabled={guardando} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button type="submit" className={boton} disabled={guardando || nombre.trim().length < 2 || !email.includes("@")}>
          Invitar asesor
        </button>
      </form>

      {mensaje && (
        <p
          role="status"
          className={`mt-3 border p-3 text-sm ${mensaje.ok ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"}`}
        >
          {mensaje.texto}
        </p>
      )}

      <ul className="mt-6 divide-y divide-neutral-200 border border-neutral-200 bg-white">
        {equipo.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">
                {p.nombre} <span className="text-xs font-normal text-ink-muted">· {p.rol === "gerencia" ? "Gerencia" : "Asesor"}</span>
              </p>
              <p className="truncate text-xs text-ink-muted">
                {p.email} · {p.activo ? "activo" : "desactivado"}
              </p>
            </div>
            {p.rol === "asesor" && (
              <div className="flex gap-2">
                {p.activo && (
                  <button type="button" className={botonSuave} disabled={guardando} onClick={() => hacer(() => reenviarInvitacion(p.id), "Invitación reenviada.")}>
                    Reenviar invitación
                  </button>
                )}
                <button
                  type="button"
                  className={botonSuave}
                  disabled={guardando}
                  onClick={() => {
                    if (!p.activo || window.confirm(`¿Desactivar a ${p.nombre}? Ya no podrá entrar al panel. Sus leads siguen asignados.`)) {
                      hacer(() => cambiarActivo(p.id, !p.activo), p.activo ? "Asesor desactivado." : "Asesor activado.");
                    }
                  }}
                >
                  {p.activo ? "Desactivar" : "Activar"}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
