# Hito W8 · Alinear la web con el contrato de Operflow (O7/O7b) y cerrar el MVP
> Diario del hito. Se agrega información; no se borra. Empezó el 2026-11-30.

## Por qué
La copia del contrato de la web era la v0.1 (17-nov). Operflow construyó O3 a O7b, y las decisiones del 26 y 27-nov cambiaron cosas de fondo:
- "No aprobó" ya no borra.
- E archiva y devuelve el render.
- El valor con medidas lo pone Operflow y el saldo se cobra con `valor_aceptado`.
- El borrado por Ley 1581 es a mano en los dos sistemas.

Si la web se conectaba sin estos cambios, habría cobrado el saldo antes de que el cliente aceptara el ajuste, Operflow no habría podido copiar las fotos (los enlaces duraban 15 min y Operflow pide 7 días) y los eventos nuevos habrían recibido 400.

## Decisiones de Alberto (2026-11-30)
- **Propuesta lista:**
  - Correo automático al cliente si dejó correo, con el enlace a su página (total, anticipo, render).
  - El asesor además tiene botones de WhatsApp y correo.
  - Igual para el ajuste de medidas y para "ya puedes pagar el saldo".
- **Reactivado:** el lead se reabre (Propuesta enviada o Diseño pagado), se desbloquean los cobros y se avisa a gerencia por correo.
- **Valores a mano:** solo gerencia, solo desde la web, y cada cambio avisa a Operflow. Como el contrato no tiene ese mensaje:
  - La propuesta del **mensaje F** queda en `docs/propuesta-mensaje-F.md`.
  - La web deja el F listo en la bandeja, sin enviarlo, hasta que Operflow lo acepte.
- **Detalles del MVP:** todos, mientras no toquen otros procesos.

## Plan por partes
W8.1 Respaldo y contrato · W8.2 Base de datos · W8.3 Ruta B · W8.4 Bandeja de salida · W8.5 Panel · W8.6 Página del cliente · W8.7 Legal · W8.8 Detalles del MVP y asesores · W8.9 Cierre.

## Qué cambió (resumen)
| Tema | Antes | Ahora (W8) |
| --- | --- | --- |
| Avisos repetidos de Operflow | Huella del cuerpo completo | Huella de `aviso_id` (si no viene, la del cuerpo) |
| Eventos B | 5 | 9: se suman `valor_aceptado`, `cancelado`, `no_aprobado` y `reactivado` |
| `etapa_cambiada` | El estado de la etapa iba a `operflow_estado` | Columnas propias de la etapa (`etapa_clave`, `orden`, estado); `operflow_estado` = estado del proyecto |
| `propuesta_lista` | Valor y URL | Además anticipo, render, vencimientos; correo automático al cliente |
| `valor_ajustado` | Habilitaba el saldo | Solo guarda el ajuste y le manda al cliente el enlace para responder |
| Saldo | Con `valor_ajustado` | Solo con `valor_aceptado` |
| Cancelado | Sin correo | Bloquea cobros y avisa a gerencia ("Devolución pendiente") |
| "No aprobó" | Borraba datos, fotos y notas | Solo cambia el estado; E archiva y devuelve el render |
| Borrar (Ley 1581) | Mandaba E | Sin mensaje; la ficha recuerda borrar en Operflow a mano |
| 410 / 409 / 413 | Reintento | 410 cancelado sin reintento; 409 y 413 fallido |
| Fotos a Operflow | Enlaces de 15 min | Enlaces de 8 días |
| Valor a mano | Gerencia, sin motivo | Gerencia, con motivo; mensaje F en espera |
| Cliente | Solo veía el cobro | Ve su propuesta, render y ajuste en su enlace |
| Autorización | `2026-11-24-v1` | `2026-11-30-v1` |
| Detalles MVP | — | Órdenes solo de tienda y en español, filtro con 7 estados, botón del asistente oculto si está apagado, consulta pública de orden mínima y con tope, tope del contacto, "mismo día hábil", calculadora de `/proyectos` → configurador |
| Asesores | Se creaban en Supabase | `/admin/asesores`: gerencia invita por correo; el asesor crea su contraseña en `/admin/clave` |

## Pasos para conectar con Operflow en Preview (los hace Alberto)
1. **Operflow → Equipo → Conexión con tu web:**
   - Dirección de la web: `https://hechomadera-web-git-w1-dce765-infohechomadera-creators-projects.vercel.app` (sin ruta).
   - Crear la clave (`opf_…`) y el secreto de avisos. Se ven una sola vez: copiarlos directo a Vercel. Claude no los copia.
   - Permitir la página de fotos: solo `seazgghpynhflxvrjpee.supabase.co` (Operflow pide el sitio sin https ni ruta). Ya está guardada (revisado 2026-12-01).
   - Ojo: al pasar a producción hay que cambiar la dirección por `https://hechomadera.com`. Eso borra el secreto y obliga a crear otra clave.
2. **Vercel → hechomadera-web → Settings → Environment Variables**, solo en **Preview** (rama `w1-w2-base`):
   - `OPERFLOW_URL`: la dirección de Operflow, sin `/` al final.
   - `OPERFLOW_API_KEY`: la clave `opf_…`.
   - `OPERFLOW_WEBHOOK_SECRET`: el secreto de avisos.
   - `CRON_SECRET`: un texto largo al azar.
   - Luego "Redeploy" del último despliegue de la rama.
3. **Vercel → Settings → Deployment Protection:** si la protección de Preview está activa, Operflow no puede entrar a la vista previa (los mensajes B y D recibirían 401 de Vercel). Hay que apagarla para Preview o usar "Protection Bypass for Automation".
4. **Probar con el ensayo `521787A3`:** en su ficha, "Reenviar a Operflow".
   - Debe salir 1 A y 2 C. En Operflow debe aparecer el proyecto con las fotos copiadas y los dos pagos.
   - El A lleva la fecha del pago del diseño (24-nov). Operflow solo acepta fechas de los últimos 30 días, así que hay que probar **antes del 24-dic**.
5. **Probar un aviso B:** cambiar una etapa del proyecto en Operflow. En la ficha debe aparecer "Etapa N: … · en curso".
6. **Ensayos nuevos (el `637D0BD9` ya no sirve: se borró con la regla vieja y su A se canceló):**
   - Lead A: diseño pagado a mano → propuesta en Operflow → llega el correo al cliente → anticipo → ajuste de medidas → el cliente acepta → saldo.
   - Lead B: diseño pagado → "No aprobó" en la web → Operflow archiva → aparece "Render (no aprobó)" con los botones de WhatsApp y correo.
7. Si todo sale bien, Alberto da el visto bueno para pasar a `main`. Después repite los pasos 1 a 3 en Production.

## Bitácora
- 2026-11-30 · W8.1: etiqueta `respaldo-2026-11-30-antes-w8`; `docs/CONTRATO-INTEGRACION.md` reemplazado por el de Operflow (O7/O7b).
- 2026-11-30 · W8.2 a W8.8 construidos en commits pequeños.
  - `5960ac7`: base de datos.
  - `c63aeb8`: ruta B y bandeja.
  - `e077576`: ficha.
  - `63c26fe`: página del cliente, legal y propuesta F.
  - `9ed35a7`: detalles del MVP.
  - `da0e614`: asesores.
  - Resultado: 401 pruebas, lint, tipos y build sin errores.
- 2026-11-30 · Validador: 8 hallazgos (ninguno grave), todos corregidos en `74700f1`:
  - La bandeja ya no se bloquea con mensajes que esperan.
  - El 410 cancela todo lo del lead.
  - Un ajuste nuevo apaga el saldo.
  - Los cobros se vencen solo en el lead que se cierra.
  - Los avisos al cliente se revisan en el servidor, con tope.
  - El render guarda su vencimiento.
  - Se avisa cuando el cliente tiene la autorización vieja.
  - Hay pruebas de permisos.
  - Resultado: 410 pruebas, lint, tipos y build sin errores.

- 2026-11-30 · Cierre de W8:
  - Respaldo en `respaldos/2026-11-30-antes-w8.json`: 3 leads; mensajes, 3 pendientes y 1 cancelado; 0 avisos.
  - Migración `20261130000100_w8_contrato_o7` aplicada en Supabase dentro de begin/commit, con la huella comprobada en el navegador. El primer pegado dañó los acentos; se detectó por la huella y no se ejecutó.
  - Verificado: 12 columnas nuevas, `cuerpo`, restricción de `operflow_estado` y funciones solo para el servidor.
  - El control anti-secretos bloqueó el push (falso positivo por el nombre del rol del servidor). Lo subió Alberto (`a405a56`).
  - Vista previa lista y registros sin errores. `/proyectos`, `/pago/lead/<inválido>` (404) y `/admin/asesores` (pide entrar) responden bien.
  - Auditor: sin desviaciones graves. Se anotó el archivo borrado `ProjectEstimator.tsx` y se actualizó ESTADO.

## Pendiente (lo hace Alberto)
1. Con su sesión de gerencia, revisar en la vista previa la ficha del `521787A3` y su página de cliente.
2. Cerrar la pestaña vacía del SQL Editor en Chrome (descartar).
3. Los pasos de "Pasos para conectar con Operflow en Preview" de arriba, antes del 24-dic.
4. Llevar `docs/propuesta-mensaje-F.md` a la sesión de Operflow.
5. Visto bueno para pasar W8 a `main`. El push a `main` volverá a chocar con el control anti-secretos: lo hace Alberto o autoriza afinar el patrón.
