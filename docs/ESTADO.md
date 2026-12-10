# Estado de Hechomadera-web
> Página única para retomar. Máximo ~50 líneas. Última actualización: 2026-12-10 (medidas antes de diseñar, sin publicar).

## Dónde vamos
- **W8 en producción** (hechomadera.com, PR #3 `94e4059` y PR #4 `e097528`). Cumple el contrato v0.3 de Operflow (hasta el mensaje G).
- Trabajo en **una sola sesión orquestadora** para la web y Operflow (decisión de Alberto, 2026-12-01). La fuente del contrato es la de Operflow.
- **Operflow conectado con producción:** dirección `https://hechomadera.com`, clave `opf_b84c…` y secreto de avisos solo en Production. La vista previa ya no está conectada.
- Probado en la vista previa con `521787A3`: A, C, B y F sin errores.
- **Cobros:** `COBROS_LEADS_ACTIVOS=true` en Production, con **tope de $1.000 por cobro** a prueba de olvidos (`lib/pagos/tope.ts`; sin variable = $1.000; solo `COBRO_TOPE_COP=sin_tope` lo quita). La página de pago se vence al aprobarse un pago. `ENABLE_PAYMENT_TEST_PAGE` está encendida para las pruebas.
- **Bloqueo de Mercado Pago:**
  - Primer pago de $1.000: Mercado Pago lo aprobó, pero como pago de prueba. No hubo cobro real.
  - Con el Access Token de producción, Mercado Pago responde **403 "At least one policy returned UNAUTHORIZED"**.
  - Crear una aplicación nueva de Checkout Pro da "Tuvimos un problema".
  - Parece una restricción de la cuenta de Mercado Pago; la resuelve Alberto (validar identidad o datos del negocio, o soporte).
- Supabase de la web con migraciones hasta `20261209000100_mensaje_g_asesor`.

## Siguiente paso exacto
1. **Medidas antes de diseñar (aprobado 10-dic):** construido y probado en las ramas `medidas-antes-de-diseno` (web) y `o11-medidas-antes` (Operflow), **sin publicar**. Textos aprobados por Alberto el 10-dic. Falta que haga la demo al socio y dé el paso a producción de los dos el mismo día. Pasos en `docs/hitos/hito-9-medidas-antes.md`.
2. **Demo al socio:** página y guion en `docs/demo-socio/`. Después, borrar los 4 clientes ficticios (con copia y sí de Alberto).
3. Rediseño estético: en pausa hasta que Alberto lo pida.
4. Cuando Mercado Pago quede habilitado: repetir el pago de $1.000 en `/pago/prueba` y luego el ejercicio con tarjeta. Después: apagar `ENABLE_PAYMENT_TEST_PAGE` y decidir `COBRO_TOPE_COP=sin_tope`.

## Riesgos y pendientes
- Mercado Pago está retirando la **API de Preferences** que usa la web: hay que pasarse a la **API de Orders** (hito aparte).
- El Client Secret de producción de Mercado Pago se vio en una lectura de Claude (no se usó). Alberto puede renovarlo.
- Los avisos `merchant_order` fallan la firma; la web usa solo los de `payment`, que sí pasan.
- Vercel Hobby no permite uso comercial (Pro US$20/mes; decide Alberto) y guarda los registros solo 1 hora.
- Claude no puede fusionar PR a `main` ni aflojar el control anti-secretos: las fusiones las hace Alberto en GitHub.
- Legal sin abogado (riesgo aceptado). La aplicación de Mercado Pago "WooCommerce-…" se borra solo con el sí de Alberto.

## Antes de empezar una sesión
- Leer solo este archivo (o `/retomar`). Rama de trabajo `medidas-antes-de-diseno`. Nunca leer `.env` ni `.env.local`.
- Operflow: carpeta `/Users/albertocotesd/Desktop/Operflow`, rama `o11-medidas-antes`, solo se habla con él por el contrato.
- En las páginas de llaves (Mercado Pago, Vercel), revisar solo con capturas, sin leer el texto.
