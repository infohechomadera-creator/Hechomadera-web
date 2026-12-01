"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { clienteNavegador } from "@/lib/supabase/navegador";

const MIN_CLAVE = 10;
const campo = "mt-2 w-full border border-neutral-300 bg-paper px-3 py-2.5 text-sm text-ink outline-none focus:border-ink";

/**
 * W8 · El asesor invitado (o que pidió reenviar su acceso) crea su contraseña con el enlace del correo.
 * El enlace trae un código de un solo uso (token_hash) que Supabase cambia por una sesión.
 */
function CrearClave() {
  const router = useRouter();
  const params = useSearchParams();
  const [fase, setFase] = useState<"verificando" | "lista" | "invalido">("verificando");
  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const token_hash = params.get("token_hash");
    const tipo = params.get("type");
    if (!token_hash || (tipo !== "invite" && tipo !== "recovery")) {
      setFase("invalido");
      return;
    }
    clienteNavegador()
      .auth.verifyOtp({ token_hash, type: tipo })
      .then(({ error: e }) => setFase(e ? "invalido" : "lista"))
      .catch(() => setFase("invalido"));
  }, [params]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (clave.length < MIN_CLAVE) return setError(`La contraseña debe tener al menos ${MIN_CLAVE} caracteres.`);
    if (clave !== repetir) return setError("Las dos contraseñas no son iguales.");
    setGuardando(true);
    const { error: e2 } = await clienteNavegador().auth.updateUser({ password: clave });
    setGuardando(false);
    if (e2) return setError("No se pudo guardar. Pide a gerencia que te reenvíe la invitación.");
    router.push("/admin/leads");
    router.refresh();
  }

  return (
    <div className="w-full max-w-sm border border-neutral-200 bg-white p-8">
      <p className="font-display text-xl font-semibold text-ink">Crea tu contraseña</p>
      {fase === "verificando" && <p className="mt-4 text-sm text-ink-muted">Revisando tu enlace…</p>}
      {fase === "invalido" && (
        <p className="mt-4 text-sm text-ink">Este enlace ya se usó o venció. Pide a gerencia que te reenvíe la invitación.</p>
      )}
      {fase === "lista" && (
        <form onSubmit={guardar} className="mt-6 space-y-4">
          <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Contraseña nueva
            <input type="password" autoComplete="new-password" required className={campo} value={clave} onChange={(e) => setClave(e.target.value)} />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Repite la contraseña
            <input type="password" autoComplete="new-password" required className={campo} value={repetir} onChange={(e) => setRepetir(e.target.value)} />
          </label>
          {error && <p className="text-sm text-red-700">{error}</p>}
          <button
            type="submit"
            disabled={guardando}
            className="w-full border border-ink bg-ink px-4 py-2.5 text-sm font-medium text-paper hover:bg-neutral-800 disabled:opacity-50"
          >
            {guardando ? "Guardando…" : "Guardar y entrar"}
          </button>
        </form>
      )}
    </div>
  );
}

export default function ClavePage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-16">
      <Suspense fallback={null}>
        <CrearClave />
      </Suspense>
    </div>
  );
}
