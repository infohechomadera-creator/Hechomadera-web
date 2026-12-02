# Estado de Hechomadera-web
> Página única para retomar. Máximo ~50 líneas. Última actualización: 2026-12-02 (ejercicio con pagos a mano).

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
1. **Ejercicio con pagos a mano: HECHO (1-2 dic).** Lead A de punta a punta hasta el acta. Lead B quedó en "No aprobó". Precios reales de Santa Marta repuestos. Informe por rol en `docs/hitos/ejercicio-pagos-a-mano-2026-12-01.md`.
2. **Falla grave:** los avisos Operflow → web dan 401 `firma no_cuadra` (24 fallidos). El secreto de Vercel Production no coincide. Alberto decidió no cambiar a firmar con la clave. Falta volver a pegar el secreto y, en Operflow, "Volver a enviar los que fallaron".
3. **Pendiente del visto bueno de Alberto:** borrar los datos de prueba con copia previa. En la web: leads `01BF3CD8`, `436FD229` y "Ensayo W7 Claude". En Operflow: `d2a728d9…`, `2c37adb9…` y `5d9aeb71…`.
4. Proponer a Alberto las 5 mejoras del informe; cada una se hace solo si la aprueba.
5. Cuando Mercado Pago quede habilitado: repetir el pago de $1.000 en `/pago/prueba` y luego el ejercicio con tarjeta. Después: apagar `ENABLE_PAYMENT_TEST_PAGE` y decidir `COBRO_TOPE_COP=sin_tope`.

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
