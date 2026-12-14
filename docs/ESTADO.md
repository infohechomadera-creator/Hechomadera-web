# Estado de Hechomadera-web
> Página única para retomar. Máximo ~50 líneas. Última actualización: 2026-12-14 (contrato v0.4 completo, en PR).

## Dónde vamos
- **W8 en producción** (hechomadera.com, PR #3 `94e4059` y PR #4 `e097528`) y medidas antes de diseñar (PR #7). Cumple el contrato v0.4 de Operflow, salvo lo de W10.
- **W10 (2026-12-14, rama `contrato-v04-web`, PR a `main` sin fusionar):** evento desconocido = 200, correo a gerencia con 410, consulta de `/api/v1/ciudades`, prueba que vigila la fórmula del precio y fechas con zona. Diario: `docs/hitos/hito-10-contrato-v04.md`.
- Trabajo en **una sola sesión orquestadora** para la web y Operflow (decisión de Alberto, 2026-12-01). La fuente del contrato es la de Operflow.
- **Operflow conectado con producción:** dirección `https://hechomadera.com`, clave `opf_b84c…` y secreto de avisos solo en Production. La vista previa ya no está conectada.
- Probado en la vista previa con `521787A3`: A, C, B y F sin errores.
- **Cobros:** `COBROS_LEADS_ACTIVOS=true` en Production, con **tope de $1.000 por cobro** a prueba de olvidos (`lib/pagos/tope.ts`; sin variable = $1.000; solo `COBRO_TOPE_COP=sin_tope` lo quita). La página de pago se vence al aprobarse un pago. `ENABLE_PAYMENT_TEST_PAGE` está encendida para las pruebas.
- **Bloqueo de Mercado Pago:**
  - Primer pago de $1.000: Mercado Pago lo aprobó, pero como pago de prueba. No hubo cobro real.
  - Con el Access Token de producción, Mercado Pago responde **403 "At least one policy returned UNAUTHORIZED"**.
  - Crear una aplicación nueva de Checkout Pro da "Tuvimos un problema".
  - Parece una restricción de la cuenta de Mercado Pago; la resuelve Alberto (validar identidad o datos del negocio, o soporte).
- Supabase de la web con migraciones hasta `20261210000100_medidas_antes`.

## Siguiente paso exacto
1. **W10:** Alberto revisa y fusiona el PR de `contrato-v04-web` (sin SQL). Después, abrir `/admin/precios` y ver que no salga aviso de ciudades.
   - Medidas antes de diseñar: publicado el 10-dic, con ensayo completo hasta el saldo.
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
- Leer solo este archivo (o `/retomar`). Rama de trabajo `contrato-v04-web` (hasta que se fusione). Nunca leer `.env` ni `.env.local`.
- Operflow: carpeta `/Users/albertocotesd/Desktop/Operflow` (leer su `main` con `git show origin/main:<ruta>`), solo se habla con él por el contrato.
- En las páginas de llaves (Mercado Pago, Vercel), revisar solo con capturas, sin leer el texto.
