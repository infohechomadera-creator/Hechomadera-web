/** Enlace wa.me usando NEXT_PUBLIC_WHATSAPP_PHONE desde .env.local */
export function getWhatsAppHref(prefillMessage?: string): string {
  // Si falta la variable, se usa el número de la empresa (antes quedaba un enlace roto a "#contacto").
  const phone = (process.env.NEXT_PUBLIC_WHATSAPP_PHONE || "573012890552").replace(/\D/g, "");
  const base = `https://wa.me/${phone}`;
  if (!prefillMessage) return base;
  return `${base}?text=${encodeURIComponent(prefillMessage)}`;
}

/**
 * Enlace wa.me para escribirle AL CLIENTE (W8): el asesor lo abre y envía el mensaje desde su WhatsApp.
 * Acepta celulares colombianos (10 dígitos que empiezan por 3, con o sin +57). null si no sirve.
 */
export function waCliente(telefono: string | null | undefined, texto: string): string | null {
  const d = (telefono ?? "").replace(/\D/g, "");
  const numero = /^3\d{9}$/.test(d) ? `57${d}` : /^573\d{9}$/.test(d) ? d : null;
  return numero ? `https://wa.me/${numero}?text=${encodeURIComponent(texto)}` : null;
}
