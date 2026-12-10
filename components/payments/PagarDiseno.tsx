"use client";

import { useState } from "react";
import { DIRECCION_MAX } from "@/lib/direccion";
import { StartCheckoutButton } from "./StartCheckoutButton";

/**
 * Pago del diseño: antes de cobrar se pide la dirección donde el equipo va a medir (2026-12-10).
 * Si ya la tenemos no se muestra (dato personal: quien tenga el enlace no debe verla), solo se puede cambiar.
 */
export function PagarDiseno({
  label,
  monto,
  pagoToken,
  ciudad,
  tieneDireccion,
}: {
  label: string;
  monto: number;
  pagoToken: string;
  ciudad: string;
  tieneDireccion: boolean;
}) {
  const [direccion, setDireccion] = useState("");
  const [cambiar, setCambiar] = useState(!tieneDireccion);

  return (
    <div className="space-y-5">
      {cambiar ? (
        <div>
          <label htmlFor="direccion" className="block text-sm font-medium text-ink">
            Dirección donde vamos a medir, en {ciudad}
          </label>
          <input
            id="direccion"
            autoComplete="street-address"
            maxLength={DIRECCION_MAX}
            placeholder="Ej: Carrera 5 # 22-10, apto 301, barrio El Prado"
            className="mt-2 w-full border border-neutral-300 bg-white px-3 py-3 text-base text-ink outline-none focus:border-ink"
            value={direccion}
            onChange={(e) => setDireccion(e.target.value)}
          />
          <p className="mt-1 text-xs text-ink-muted">Solo la usamos para la visita y la instalación.</p>
        </div>
      ) : (
        <p className="text-sm text-ink-muted">
          Ya tenemos la dirección donde vamos a medir.{" "}
          <button type="button" className="underline" onClick={() => setCambiar(true)}>
            Cambiarla
          </button>
        </p>
      )}
      <StartCheckoutButton
        label={label}
        title="pago_diseno"
        unitPrice={monto}
        pagoToken={pagoToken}
        direccion={cambiar ? direccion : undefined}
        direccionObligatoria={!tieneDireccion}
      />
    </div>
  );
}
