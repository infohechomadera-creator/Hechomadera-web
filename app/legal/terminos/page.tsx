import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  robots: { index: false, follow: false },
};

export default function TerminosPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
      <h1 className="font-display text-3xl font-semibold text-ink">Términos y condiciones de uso del sitio</h1>
      <p className="mt-2 text-sm text-ink-muted">Última actualización: 10 de diciembre de 2026.</p>

      <div className="mt-8 space-y-6">

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">1. Identificación</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            El sitio web Hechomadera (en adelante, el &quot;Sitio&quot;) es operado por Hechomadera. El uso del Sitio implica la aceptación de estos términos.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">2. Servicios</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            El Sitio ofrece información sobre productos de marketplace, proyectos a medida y canales de contacto. Las cotizaciones y
            contratos específicos se formalizan fuera del Sitio o mediante documentos aparte, según el proceso comercial de Hechomadera.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">3. Compras y pagos</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            Los pagos en línea se procesan a través de Mercado Pago. El usuario acepta las condiciones y políticas de dicho proveedor.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">4. Proyectos a medida: diseño, anticipo y saldo</h2>
          <ul className="mt-3 list-inside list-disc space-y-2 text-sm leading-relaxed text-ink-muted">
            <li>
              El rango de precio que muestra el configurador es una estimación con las medidas que nos das; no es una oferta. El valor
              final sale de la propuesta de diseño.
            </li>
            <li>
              <strong className="text-ink">Diseño:</strong> tiene un valor fijo por producto que se paga antes de diseñar e
              incluye la visita para medir tu espacio. Si apruebas la propuesta, ese valor se descuenta del anticipo.
            </li>
            <li>
              <strong className="text-ink">Medición:</strong> vamos a medir tu espacio en máximo 3 días hábiles después del pago, y te
              enviamos la propuesta en máximo 48 horas después de medir. Sin esas medidas no podemos diseñar: si no permites la visita,
              no hacemos el diseño y su valor no se devuelve.
            </li>
            <li>
              <strong className="text-ink">El diseño no es reembolsable.</strong> Si no apruebas la propuesta, recibes el render, es
              tuyo y Hechomadera no lo usa. Conservamos tus datos y tu proyecto por si más adelante quieres retomarlo; si prefieres que los borremos, pídelo por la página de contacto.
            </li>
            <li>
              <strong className="text-ink">Anticipo:</strong> al aprobar la propuesta pagas el 35% del valor final menos el diseño ya
              pagado. El valor final ya sale con las medidas que tomamos. Con el anticipo empieza la producción.
            </li>
            <li>
              <strong className="text-ink">Saldo:</strong> es el valor final menos el diseño y el anticipo. Lo pagas cuando tu proyecto pasa
              el control de calidad, antes de la entrega.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">5. Propiedad intelectual</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            Contenidos, marcas y materiales del Sitio están protegidos. No se autoriza reproducción sin consentimiento expreso.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">6. Limitación de responsabilidad</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            El Sitio se ofrece con la información disponible en cada momento. Hechomadera no será responsable por daños derivados del uso del Sitio fuera de su control.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">7. Ley aplicable</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            Para conflictos relacionados con el uso del Sitio se aplicará la legislación de la República de Colombia y la jurisdicción competente en Colombia.
          </p>
        </section>
      </div>
    </div>
  );
}
