# Estado de Hechomadera-web
> Página única para retomar. Máximo ~50 líneas. Última actualización: 2026-12-01 (sesión orquestadora web + Operflow).

## Dónde vamos
- **W8 en producción** (hechomadera.com, PR #3 `94e4059` y PR #4 `e097528`). Cumple el contrato v0.2 de Operflow (O7/O7b + mensaje F).
- Trabajo en **una sola sesión orquestadora** para la web y Operflow (decisión de Alberto, 2026-12-01). El contrato v0.2 es igual en los dos repositorios; la fuente es la de Operflow.
- **Operflow conectado con producción:** dirección `https://hechomadera.com`, clave `opf_b84c…` y secreto de avisos solo en Production. La vista previa ya no está conectada.
- Probado en la vista previa con `521787A3`: A, C, B y F sin errores.
- **Cobros:** `COBROS_LEADS_ACTIVOS=true` en Production, con **tope de $1.000 por cobro** a prueba de olvidos (`lib/pagos/tope.ts`; sin variable = $1.000; solo `COBRO_TOPE_COP=sin_tope` lo quita). La página de pago se vence al aprobarse un pago. `ENABLE_PAYMENT_TEST_PAGE` está encendida para las pruebas.
- **Bloqueo de Mercado Pago:**
  - Primer pago de $1.000: Mercado Pago lo aprobó, pero como pago de prueba. No hubo cobro real.
  - Con el Access Token de producción, Mercado Pago responde **403 "At least one policy returned UNAUTHORIZED"**.
  - Crear una aplicación nueva de Checkout Pro da "Tuvimos un problema".
  - Parece una restricción de la cuenta de Mercado Pago; la resuelve Alberto (validar identidad o datos del negocio, o soporte).
- 422 pruebas, lint y tipos sin errores. Supabase con migraciones hasta `20261130000100_w8_contrato_o7`.

## Siguiente paso exacto
1. **Ejercicio completo con pagos a mano** (decidido por Alberto 2026-12-01), en **Santa Marta**:
   - Precios de prueba: diseño $500, anticipo 50%, valor $2.000 (500 + 500 + 1.000).
   - Antes de cambiarlos, anotar los precios vigentes para volver a ponerlos.
   - Recorrido: lead real desde hechomadera.com → pago del diseño a mano → A a Operflow → Diseño con render → propuesta (D, precios) → anticipo → medidas y `valor_aceptado` → saldo → producción → acta. Luego un lead B "No aprobó" (E).
   - Evaluar desde cada persona: cliente, asesor, gerencia, supervisor, jefe de taller, carpintero e instalador.
2. Cuando Mercado Pago quede habilitado: repetir el pago de $1.000 en `/pago/prueba` y luego el ejercicio con tarjeta.
3. Después de las pruebas: apagar `ENABLE_PAYMENT_TEST_PAGE`, volver a poner los precios reales y decidir con Alberto cuándo poner `COBRO_TOPE_COP=sin_tope`.

## Riesgos y pendientes
- Mercado Pago está retirando la **API de Preferences** que usa la web: hay que pasarse a la **API de Orders** (hito aparte).
- El Client Secret de producción de Mercado Pago se vio en una lectura de Claude (no se usó). Alberto puede renovarlo.
- Los avisos `merchant_order` fallan la firma; la web usa solo los de `payment`, que sí pasan.
- Vercel Hobby no permite uso comercial (Pro US$20/mes; decide Alberto) y guarda los registros solo 1 hora.
- Claude no puede fusionar PR a `main` ni aflojar el control anti-secretos: las fusiones las hace Alberto en GitHub.
- Legal sin abogado (riesgo aceptado). La aplicación de Mercado Pago "WooCommerce-…" se borra solo con el sí de Alberto.

## Antes de empezar una sesión
- Leer solo este archivo (o `/retomar`). Rama de trabajo `w1-w2-base`. Nunca leer `.env` ni `.env.local`.
- Operflow: carpeta `/Users/albertocotesd/Desktop/Operflow`, rama `o9-conexion-web`, solo se habla con él por el contrato.
- En las páginas de llaves (Mercado Pago, Vercel), revisar solo con capturas, sin leer el texto.
