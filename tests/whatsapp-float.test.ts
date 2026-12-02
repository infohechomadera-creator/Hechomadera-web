/** El botón flotante de WhatsApp no debe tapar la barra de abajo del configurador (mejora 6, 2026-12-02). */
import { describe, expect, it } from "vitest";
import { posicionWhatsApp, tieneBarraAbajo } from "@/components/layout/WhatsAppFloat";

describe("botón flotante de WhatsApp", () => {
  it("en el configurador queda siempre arriba de la barra, en todos los anchos", () => {
    expect(tieneBarraAbajo("/cocinas/configurar")).toBe(true);
    expect(posicionWhatsApp("/cocinas/configurar")).toBe("bottom-36");
    expect(posicionWhatsApp("/cocinas/configurar")).not.toContain("sm:bottom-6");
  });

  it("en las demás páginas baja a la esquina desde 640 px", () => {
    for (const ruta of ["/", "/cocinas", "/contacto", "/cocinas/configurador-x"]) {
      expect(tieneBarraAbajo(ruta)).toBe(false);
      expect(posicionWhatsApp(ruta)).toBe("bottom-36 sm:bottom-6");
    }
  });
});
