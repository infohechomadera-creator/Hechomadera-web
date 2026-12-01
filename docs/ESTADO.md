# Estado de Hechomadera-web
> Página única para retomar. Máximo ~50 líneas. Última actualización: 2026-11-30.

## Dónde vamos
- W0–W6 en producción (hechomadera.com). W7 cerrado sin dinero real (etiqueta `hito-7`); el W7 con plata real queda como **W7b**.
- **W8 hecho en la vista previa (etiqueta `hito-8`), sin pasar a `main`:** la web cumple el contrato O7/O7b de Operflow.
  - "No aprobó" ya no borra datos, hay eventos B nuevos y el saldo solo se cobra tras `valor_aceptado`.
  - Además: 410, fotos de 8 días, mensaje F en espera, página del cliente con propuesta y render, legal `2026-11-30-v1`, detalles del MVP y `/admin/asesores`.
  - Diario: `docs/hitos/hito-8.md`.
- Supabase (ref `seazgghpynhflxvrjpee`): migraciones hasta `20261130000100_w8_contrato_o7`, aplicada y verificada el 2026-11-30. Respaldo local en `respaldos/2026-11-30-antes-w8.json`.
- **Producción sigue con el código de W7 y ya usa la base de W8.** Hoy no hay riesgo porque no hay leads reales con el diseño pagado, pero conviene pasar W8 a `main` pronto, con el visto bueno de Alberto.
- Probado: 410 pruebas y lint sin errores. Vista previa `a405a56` lista, registros de Vercel sin errores, y `/proyectos`, la página del cliente y `/admin/asesores` responden bien.
- Cobros a leads en pausa en producción (`COBROS_LEADS_ACTIVOS` sin valor). La vista previa cobra solo con credencial de prueba.
- Agente de IA construido y apagado. Operflow: aún sin conectar.
- Vista previa: https://hechomadera-web-git-w1-dce765-infohechomadera-creators-projects.vercel.app

## Siguiente paso exacto (lo hace Alberto)
0. **Urgente, antes del 2-dic a las 13:00 UTC:** en Vercel, hacer "Redeploy" de producción y de la vista previa `w1-w2-base`. Vercel pide un código por correo.
   - Las claves de Operflow ya están solo en Preview (2026-12-01), pero el despliegue de producción todavía las tiene. Hasta hoy no se ha enviado nada.
   - Pasar también `OPERFLOW_URL` a Preview (Edit → Environments). Pide el mismo código.
1. Con su sesión de gerencia en la vista previa, revisar la ficha del ensayo `521787A3` y su página de cliente (enlace desde la ficha). Claude no pudo porque no escribe contraseñas.
2. Cerrar la pestaña vacía del SQL Editor de Supabase en Chrome y elegir "descartar".
3. **Conectar Operflow en Preview:** pasos 1 a 6 de "Pasos para conectar con Operflow en Preview" en `docs/hitos/hito-8.md`.
   - Clave y secreto directo a Vercel, solo en Preview.
   - `CRON_SECRET`.
   - Protección de Preview.
   - Probar con `521787A3` **antes del 24-dic**.
4. Llevar `docs/propuesta-mensaje-F.md` a la sesión de Operflow, que debe aceptarlo antes de encender F.
5. Si todo sale bien, dar el visto bueno para pasar W8 a `main` y repetir la conexión en Production.

## Riesgos abiertos
- Vercel Hobby no permite uso comercial (Pro US$20/mes; decide Alberto). Supabase gratis se pausa tras 1 semana sin uso.
- El control anti-secretos bloquea cualquier `git push` que incluya la migración W8: la palabra del rol del servidor da falso positivo. Claude no lo evita.
  - Alberto puede subirlo él mismo o autorizar que se afine el patrón.
  - Esto pasará de nuevo al llevar W8 a `main`.
- Producción tiene credencial real de Mercado Pago, protegida por la pausa de cobros. `MERCADOPAGO_WEBHOOK_ENFORCE` no está en `true`.
- Clientes con la autorización vieja `2026-11-24-v1` que no aprueben: la web avisa a gerencia para que borre sus datos (Ley 1581) o pida permiso.
- Legal sin abogado (riesgo aceptado). `SUPABASE_SECRET_KEY` aún no es tipo Secret. Agente sin probar con la llave real.

## Pendientes para W7b (dinero real)
- Precios reales en `/admin/precios`, asesor real (invitar desde `/admin/asesores`) y fotos reales.
- Encender `COBROS_LEADS_ACTIVOS=true` solo en Production. Llave de Anthropic al final.
- Por definir: 5 diseños base, costo de la visita de medición y métricas de conversión.

## Antes de empezar una sesión
- Leer solo este archivo (o `/retomar`). Trabajar en la rama `w1-w2-base`.
- Nunca leer `.env` ni `.env.local`. Operflow solo por `docs/CONTRATO-INTEGRACION.md`.
- No correr `npm run build` con el servidor de desarrollo encendido.
- Para pegar SQL en Supabase: `pbcopy` con `LC_ALL=en_US.UTF-8` y comparar la huella en el navegador.
