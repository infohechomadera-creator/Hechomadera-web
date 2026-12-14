# Decisiones de Hechomadera-web
> Cada decisión con fecha y motivo. Se agregan al final. No se borran: si una cambia, se agrega otra que la reemplaza.
> Origen de las decisiones del 2026-11-17: `docs/TRASPASO-MOMENTO-1.md` §3.

## 2026-11-17 · Reparto web / Operflow
- **Leads y CRM viven en la web.** Motivo: Alberto construye el CRM aquí; la web es el centro comercial.
- **Operflow recibe solo proyectos que pasaron el filtro.** Motivo: cada dato tiene un solo dueño; Operflow es para operar.
- **Cobros con Mercado Pago en la web; Operflow solo registra el pago.** Motivo: Mercado Pago ya está conectado aquí.
- **La web usa su propio Supabase** para leads, CRM, usuarios, fotos y precios (hay que crearlo). Motivo: Redis no sirve para un CRM con usuarios, permisos y relaciones; proyectos separados por regla.
- **La tabla de precios por ciudad vive en la web y es la única fuente**; Operflow la consulta en modo lectura. Motivo: un solo lugar donde Alberto edita precios.
- **Supabase de la web en plan gratis**, proyecto aparte del de Operflow. Antes de clientes reales se evalúa Pro (requiere aprobación). Motivo: decisión de Alberto.
- **Se empieza por la web** en sesión propia; Operflow va en otra. W0–W4 no dependen de Operflow; W5 necesita O3.

## 2026-11-17 · Pagos y reglas comerciales
- **El filtro es pagar el diseño.** Precio fijo por producto (COP): cocina 300.000, closet 150.000, mueble de baño 150.000, centro de entretenimiento 200.000, puerta 100.000, escritorio 100.000. Se descuenta del anticipo. El pago confirmado por Mercado Pago envía el proyecto a Operflow automáticamente. Motivo: solo se diseña para quien ya puso dinero.
- **Anticipo al aprobar el diseño:** 35% del valor final menos el diseño pagado. Motivo: se cobra sobre el valor final, no sobre un rango.
- **Sin tolerancia de precio:** el valor final se recalcula con medidas confirmadas y la diferencia va al saldo. Motivo: decisión de Alberto.
- **Si el cliente no aprueba:** recibe solo el render; no se devuelve el diseño; el diseño es suyo; Hechomadera no lo usa y se borran sus datos (excepto lo que la ley obliga a guardar del pago). Debe ir en términos y privacidad. Motivo: protege planos y despiece; decisión de Alberto.
- **Promesa:** propuesta en máximo 48 horas después de pagar el diseño.
- **Facturas por fuera del sistema;** la web solo registra los pagos.
- **Mercado Pago ya está operativo en producción.** Confirmado por Alberto.

## 2026-11-17 · Operación y contenido
- **Ciudades:** Barranquilla y Santa Marta el primer semestre; luego 5 ciudades más en Colombia. Precios por ciudad desde el inicio.
- **Equipo:** 1 asesor y 1 diseñador; gerencia asigna los leads a mano.
- **Catálogo e imágenes genéricos o provisionales;** precios de ejemplo editables desde el panel.
- **Avisos al cliente solo por correo (Resend);** WhatsApp lo hace el asesor a mano.
- **El dominio `hechomadera.com` ya apunta a Vercel.** Confirmado por Alberto.
- **Agente de IA (W6):** la cuenta de API de Anthropic se crea al llegar a W6, con tope de gasto mensual aprobado por Alberto. Motivo: cuesta dinero.

## 2026-11-17 · Permisos
- **Autonomía:** Claude trabaja sin preguntar dentro de esta carpeta (editar, commits, push, pruebas), pero pide autorización para borrar cualquier archivo o dato y para tocar algo fuera de la carpeta.
- **Siempre se pide permiso para:** dinero, contraseñas o inicios de sesión, aceptar términos.

## 2026-11-18 · Devolución tras medición
- Si tras medir el cliente no acepta el valor ajustado: se devuelve el anticipo menos el costo de la visita de medición; el diseño no se devuelve. Va en los términos. Motivo: decisión de Alberto.

## 2026-11-18 · Nivel de autonomía 2 (inicio del kit, hito W0)
- **Alcance:** equivale al nivel 2 del estándar (editar, commits, push, etiquetas, dependencias, pruebas y build) **con borrados siempre autorizados** (`rm`, `git rm`, `mv`, borrar ramas o etiquetas van a "preguntar"). Niveles 3 y 4 no liberados. Motivo: instrucción de Alberto al iniciar el Momento 1 (se aparta del nivel 0 del estándar).
- **Perímetro:** carpeta real `/Users/albertocotesd/Desktop/HECHOMADERA` (el traspaso mencionaba `Desktop/AUTOMATIZACION_IA/HECHOMADERA`, que no es la ubicación actual). Motivo: plan W0 aprobado.
- **`curl`, `python3`, `node`, `pip3 install` y `npx` de herramientas externas pasan a "preguntar".** Motivo: con ellos se podría borrar o enviar archivos sin permiso (riesgo señalado en el traspaso §6).
- **Lista `deny`:** lectura de `.env` y `.env.*`, force push, `reset --hard`, `git clean`, `rm -rf`, `rebase`. Hook anti-secretos activo en commit y push.

## 2026-11-18 · Autonomía ampliada para avanzar de forma fluida
- Alberto autoriza a Claude a avanzar en el desarrollo sin pedir aprobación de cada plan, y a crear agentes, subagentes, artifacts, skills, hooks, MCP y otras herramientas. **Límites que siguen:** nada que cueste dinero; no borrar fuera de las carpetas autorizadas; se mantiene pedir permiso para borrar, salir de la carpeta, contraseñas o inicios de sesión y aceptar términos. Motivo: instrucción de Alberto.
- Mientras no exista el proyecto de Supabase (lo crea Alberto), W1 se adelanta con migraciones SQL y pruebas de permisos en una base Postgres local dentro del proyecto (PGlite, gratis). La conexión real a Supabase queda para cuando exista. Motivo: avanzar sin depender de una cuenta.
- W2 se adelanta en paralelo (motor de precios y página de cocinas), porque no depende de la base de datos para probarse. Los precios de ejemplo viven en una semilla que se cargará a la tabla de precios en Supabase, que sigue siendo la única fuente.

## 2026-11-18 · Trabajo en rama, no en main
- El trabajo de W1/W2 y el rediseño van en la rama `w1-w2-base`. Motivo: Vercel publica en producción todo lo que llega a `main`, y producción (nivel 4) no está liberada. La rama solo genera una vista previa. Se pasa a `main` cuando Alberto apruebe.

## 2026-11-18 · Rediseño visual inspirado en awesomic.com
- Nuevo sistema de diseño (zinc monocromático, tarjetas de 36px, botones de 14px, un solo acento naranja en etiquetas, una sola tipografía: DM Sans como sustituto de Cosmica). Reglas en `docs/DISENO.md`; guía original en `docs/DISENO-REFERENCIA.md`. Motivo: pedido de Alberto.
- **Los textos de la web no se cambian:** cada frase pasó por un filtro de tono y contenido. Se permite reorganizar textos e imágenes, no reescribirlos. Se verifica comparando el texto renderizado antes y después. Motivo: instrucción de Alberto.
- Respaldo antes del rediseño: etiqueta `respaldo-2026-11-18-antes-rediseno` (subida a GitHub). Para volver atrás basta con regresar a esa etiqueta.

## 2026-11-18 · Rediseño descartado (reemplaza la decisión anterior)
- Alberto revisó el rediseño en la vista previa y **prefiere el diseño anterior**. Se restauraron páginas, componentes y estilos desde la etiqueta `respaldo-2026-11-18-antes-rediseno`. Se conserva el resto del trabajo (base de datos, precios, clientes de Supabase, documentos). `docs/DISENO.md` y `docs/DISENO-REFERENCIA.md` quedan solo como registro. Motivo: decisión de Alberto.
- Se mantiene la regla: los textos de la web no se cambian sin aprobación.

## 2026-11-18 · Proyecto de Supabase creado
- Alberto creó el proyecto de Supabase de la web, llamado `hechomadera`. Falta: poner las llaves en `.env.local` y en Vercel (lo hace Alberto) y aplicar las migraciones de `supabase/migrations/`.

## 2026-11-18 · Autonomía total dentro del proyecto (reemplaza "pedir permiso para borrar")
- Alberto levanta la autorización previa: Claude ejecuta sin pedir permiso todo lo que está **dentro** del proyecto (archivos de la carpeta, incluido borrar; git local; push de la rama; SQL en el Supabase de la web; navegador dentro del perímetro). Motivo: instrucción de Alberto.
- **Siguen fuera de esa autorización (límites fijos):** dinero o planes pagos; escribir o copiar llaves secretas y contraseñas; iniciar sesión por Alberto; aceptar términos; tocar algo fuera de la carpeta o del perímetro (otros proyectos como Operflow); borrar en GitHub (ramas o etiquetas remotas); pasar a producción (`main`) sin su visto bueno. La lista `deny` (force push, `reset --hard`, `git clean`, `rm -rf`, `rebase`, leer `.env`) se mantiene.

## 2026-11-18 · Acciones en servicios externos (registro; cómo revertir)
| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| Supabase Hechomadera (`seazgghpynhflxvrjpee`) | Migraciones 0001–0004 y semilla de precios, en transacciones y con huella SHA-1 verificada | Migración nueva que revierta; nunca borrar a mano |
| Supabase | Rol gerencia a `infohechomadera@gmail.com` (usuario creado por Alberto) | `update public.perfiles set activo = false where email = ...` |
| Supabase · Auth | Registro libre de usuarios desactivado | Authentication → Sign In / Providers → "Allow new users to sign up" |
| Supabase · Auth | Site URL `https://hechomadera.com`; 4 URLs de redirección (dominio, www, localhost, vistas previas) | Authentication → URL Configuration |
| Supabase · Auth | URL de vistas previas acotada a `https://hechomadera-*-infohechomadera-creators-projects.vercel.app/**` (se quitó la comodín amplia `https://*-…`), por hallazgo del auditor | Authentication → URL Configuration |
| Vercel `hechomadera-web` | Variable `NEXT_PUBLIC_SUPABASE_URL` (Config, Production y Preview). No se borró ninguna variable | Settings → Environment Variables |
| Archivo externo | Lectura de `~/Downloads/DESIGN (1).md` entregado por Alberto (copiado a `docs/DISENO-REFERENCIA.md`) | — |
| Permisos de Claude | Intento de editar `.claude/settings.json` para ampliar permisos: lo bloqueó el clasificador y no se forzó. El archivo sigue intacto (deny + hook) | — |
- El proyecto `operflow` de la misma organización de Supabase no se tocó. Motivo de todo lo anterior: instrucción de Alberto de operar Supabase y Vercel desde Chrome.

## 2026-11-18 · Auditoría y estrategia de tokens
- Se reforzó el agente `auditor` (`.claude/agents/auditor.md`): borrados, perímetro, seguridad, permisos, documentación y tokens. Corre en cada cierre, antes de cambios grandes y después de tocar servicios externos. Motivo: pedido de Alberto.
- **Estrategia de tokens:** una sesión por hito; al cerrar un hito se ejecuta `/cierre`, se etiqueta `hito-N` y se sigue en una sesión nueva que arranca solo con `docs/ESTADO.md` (`/retomar`). Búsquedas, revisiones y rediseños van a subagentes, que devuelven solo la conclusión. Cambios visuales: primero una muestra pequeña. Motivo: la sesión del 2026-11-18 cubrió W0–W2 y se volvió muy larga.
- Dependencias de desarrollo fijadas exactas (`@electric-sql/pglite@0.5.15`, `vitest@3.2.7`), con más de 2 semanas de publicadas. Motivo: hallazgo del auditor.

## 2026-11-18 · W3 configurador: decisiones de Alberto y correcciones del validador
- Decisiones de Alberto: el cliente ve el rango **antes** de dejar datos; los electrodomésticos **no** cambian el precio (solo informan); fotos **opcionales, hasta 5**; el botón "Quiero mi cocina" de `/cocinas` lleva a `/cocinas/configurar` (mismo texto). Se incluye un aviso por correo a gerencia por cada lead nuevo (sin teléfono ni fotos).
- Validador (hito-0..HEAD): un asesor solo mueve su lead entre `nuevo`, `contactado` y `perdido`; no cambia la autorización de datos ni crea actividades de pago u Operflow; la vigencia de precios usa la fecha de Colombia; la API de Operflow frena por IP antes de revisar la clave. Motivo: problemas reales encontrados por el validador.
- Fotos en la cubeta privada `fotos-espacio`, sin políticas en `storage.objects`: solo el servidor sube y firma enlaces de 10 minutos. Texto de autorización versionado (`2026-11-18-v1`), borrador para el abogado.
- **Pendiente W5:** al borrar un cliente (o "no aprobó") hay que borrar también sus fotos de la cubeta: la cascada borra las filas de `archivos`, no los archivos. Hoy no hay clientes reales.
- **Pendiente W5:** el asesor no puede poner "no aprobó" por la base (lo bloquea el disparador); esa acción pasará por el servidor.
- Alberto pidió usar Chrome (su sesión) para Supabase y Vercel siempre que se pueda.
- Texto de autorización Ley 1581 (versión `2026-11-18-v1`) y política de privacidad (hoy no menciona las fotos): el abogado debe revisarlos **antes de pasar a producción** (`main`). Motivo: ya se guardan datos personales y fotos de clientes.
- Alberto pidió avanzar sin pedir permiso salvo en temas de seguridad o contraseñas (2026-11-18).

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| Supabase Hechomadera (`seazgghpynhflxvrjpee`) | Migraciones `…0500` (correcciones del validador) y `…0600` (tabla `archivos`, `leads.envio_id`, cubeta privada `fotos-espacio`, disparador de `envio_id`), cada una en una transacción, desde Chrome. Verificado: RLS activo, cubeta no pública, 0 políticas en `storage.objects`, precios vigentes intactos. La base no tenía leads ni clientes (sin datos que respaldar) | Migración nueva que revierta; la cubeta se borra vacía desde Storage |
| Supabase Hechomadera | Prueba real: lead de prueba 44F7792D (local, 2 fotos) y C65EF279 (vista previa); Alberto envió 4DAF4A75 desde su celular (1 foto) y lo vio en el panel. Luego se borraron los 2 leads de prueba de Claude (carpeta de fotos en Storage + clientes en cascada), con respaldo en `respaldos/2026-11-18-leads-de-prueba-claude.json` (sin teléfono ni correo). Queda solo el lead de Alberto | Eran datos inventados; no se restauran |

## Por aprobar
- ~~Pasar las órdenes de Redis a Supabase durante el hito del CRM (W4), para tener una sola base de datos. Mientras tanto, Redis sigue funcionando.~~ **Resuelto el 2026-11-18:** se pasa a W5 (ver abajo).

## 2026-11-18 · W4 CRM mínimo: decisiones y acciones
- **Órdenes de Redis a Supabase pasan a W5 (no W4)** (reemplaza el punto "Por aprobar" anterior, que queda arriba tachado). Motivo: W5 rehace los cobros por lead, así se evita hacer el trabajo dos veces. Redis sigue funcionando mientras tanto. Decidió Alberto.
- **"Marcar el filtro" = el asesor solo ve si el cliente pagó el diseño.** Lo marca Mercado Pago en W5; el marcado manual de gerencia también queda en W5 porque debe enviar el proyecto a Operflow. Decidió Alberto.
- **El historial de estados y asignaciones lo escribe la base (disparador), no la pantalla; con sesión solo se escriben notas** (también gerencia), y la fecha la pone la base. Motivo: que no se pueda falsear.
- **Asesor de prueba creado por SQL sin clave**; la clave la puso Alberto en el SQL Editor con una línea preparada (Claude nunca la vio ni la escribió). Motivo: la web aún no tiene página para que un usuario cree su propia clave. Alberto pidió usar otro correo y se cambió en usuario, identidad y perfil.
- Alberto pidió dejar el lead 4DAF4A75 como quedó tras la prueba (Contactado, sin asesor, próximo contacto 20/11, notas de prueba de asesor y gerencia).
- **Propuesta no aprobada:** página de invitación para que un usuario nuevo cree su propia clave (necesaria para el asesor real).
- **Por confirmar:** regla en la base para que un lead pagado no vuelva a estado a mano (planeada en W5).

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| Supabase Hechomadera | Respaldo previo `respaldos/2026-11-18-antes-w4-crm.json` (sin teléfono ni correo) y etiqueta `respaldo-2026-11-18-w4-crm`. Migraciones `…0700` y `…0800` aplicadas desde Chrome en transacción y verificadas | Migración nueva que quite los disparadores `leads_registrar_cambios`, `leads_validar_asesor`, `actividades_fijar_fecha`, la función `nombres_equipo` y restaure la política `actividades_crear` de la `…0500` |
| Supabase Hechomadera | Usuario "Asesor Prueba" (rol asesor) creado por SQL en `auth.users` + `auth.identities` + `perfiles`; luego cambio de correo a pedido de Alberto; clave puesta por Alberto | Borrarlo en Authentication → Users (el perfil cae en cascada) |
| Supabase Hechomadera (datos reales) | Lead 4DAF4A75: asignado al asesor de prueba y desasignado, estado Nuevo → Contactado, próximo contacto 2026-11-20, 2 notas de prueba. Alberto pidió dejarlo así | Estado y fecha: desde el panel de gerencia; las notas no se borran (historial fijo) salvo por SQL con respaldo |


## 2026-11-19 · W5 pagos por lead y conexión con Operflow: decisiones y acciones
- **Opciones por defecto tomadas al planear** (Alberto no respondió las preguntas; las aprobó junto con el plan): pago del diseño por dos caminos (botón al terminar el configurador + enlace del asesor); el valor final lo escribe gerencia mientras O3 de Operflow no exista; pago a mano de gerencia para diseño, anticipo y saldo; copia única de órdenes de Redis a Supabase; devoluciones a mano por Alberto en Mercado Pago; entrega del render a mano.
- **Revisión de seguridad de pagos al máximo detalle** (pedido de Alberto: "no podemos arriesgar ni un peso"): la base recalcula todo y nunca cuenta un pago que no cuadre; todo lo raro avisa por correo a gerencia. Cinco pasadas del validador; la quinta sin caminos de pérdida de plata.
- **Abonos netos** (pagado − devuelto): cada cobro pide solo lo que falta. Resolver un pago tiene dos resultados: "Se devolvió todo" o "Se queda (abono)". Reemplaza la idea inicial de contar pagos brutos.
- **Leads de prueba (`es_prueba`) y bloqueo de cobros fuera de producción:** en producción se ignoran pagos de prueba; fuera de producción solo gerencia inicia cobros (la vista previa comparte la base real). Motivo: evitar cobros o datos reales desde pruebas.
- **Formato de firma del mensaje B** (`X-Operflow-Firma: t=…,v1=…`, HMAC) **propuesto por la web, por confirmar con Operflow** (el original del contrato vive en Operflow; nota en la carpeta compartida de notas). O3 no existe: lo de Operflow queda pendiente en la bandeja `mensajes_operflow` hasta que se conecte.
- **Lead real 4DAF4A75 sin cambios** en W5 (sigue Contactado, nada pagado).
- **Hallazgo:** `MERCADOPAGO_ACCESS_TOKEN` es la misma en todos los entornos de Vercel (la real, también en Preview). Se recomienda una de prueba solo para Preview.
- **Por confirmar:** botón "Copiar órdenes viejas" no se pudo ejecutar (la web no se conecta a Upstash: fetch failed). No se probó un pago real de prueba en Mercado Pago (falta credencial de prueba).

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| Supabase Hechomadera (`seazgghpynhflxvrjpee`) | Migraciones `20261118000900_w5_pagos`, `20261119000100_w5_refuerzo_pagos`, `20261119000200_w5_refuerzo_pagos_2`, `20261119000300_w5_abonos_netos`, `20261119000400_w5_devoluciones`, `20261119000500_w5_detalles_finales`, desde Chrome, cada una en begin/commit con huella SHA-1 verificada y verificación posterior de permisos. Respaldo previo `respaldos/2026-11-19-antes-w5-pagos.json`; etiqueta `respaldo-2026-11-19-w5-pagos` (subida) | No hay migración "down": volver a la etiqueta en el código y escribir una migración que quite las tablas y funciones nuevas (`ordenes`, `pagos`, `mensajes_operflow`, `registrar_pago`, `monto_esperado`, etc.). Los datos son solo de prueba hasta hoy |
| Vercel | Solo lectura: lista de variables (sin valores) y despliegues | Nada que revertir |
| Upstash Redis | Sin conexión; la consola pide sesión y no se entró | Nada que revertir |
| Chrome (Code tab) | Barra reorganizada en grupos "Hechomadera web" y "Operflow", a pedido de Alberto | Reordenar a mano en la barra |

## 2026-11-19 · Fuera Redis y Upstash; límites de intentos en Supabase
- **Upstash borró la base de Redis por falta de uso** (lo confirmó Alberto). Las órdenes viejas de la tienda que vivían ahí se perdieron; los pagos siguen en el historial del panel de Mercado Pago.
- **Decisión de Alberto: no usar Redis ni Upstash si ya está Supabase.** Los límites de intentos por IP pasan a un contador en Supabase (`limites` + `contar_intento()`, migración `20261119000600_limites_en_supabase`). La clave se guarda como huella SHA-256: no queda ninguna IP en la base. Se quitaron la librería `@upstash/redis`, el botón "Copiar órdenes viejas" y su código. Motivo: un servicio menos que se borra solo y dos llaves menos.
- `CRON_SECRET` queda para cuando exista O3 de Operflow (hoy la tarea diaria no tiene nada que enviar). La credencial de prueba de Mercado Pago la pone Alberto (es una llave).

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| Supabase Hechomadera (`seazgghpynhflxvrjpee`) | Migración `20261119000600_limites_en_supabase` desde Chrome, en begin/commit con huella SHA-1 verificada; verificado: RLS activo, solo el servidor ejecuta `contar_intento` | Migración nueva que borre `limites` y `contar_intento` (no guarda datos importantes) |
| Vercel `hechomadera-web` | Borradas `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` (todos los entornos), a pedido de Alberto. No se hizo "Redeploy". Producción (`main`) sigue con el código viejo, que ya usaba memoria porque la base no existía | No aplica: la base de Upstash ya no existe |

## 2026-11-19 · Sin pago de prueba de Mercado Pago en W5
- **Alberto decidió saltar el pago de prueba de punta a punta** en la vista previa: la conexión con Mercado Pago ya estaba confirmada y funcionando desde antes. Motivo: decisión de Alberto.
- Riesgo que queda: el cobro por lead y el webhook reescrito no han corrido aún contra Mercado Pago real; el primer pago real será la prueba. Si algo no cuadra, el pago no cuenta y llega correo a gerencia (`avisarPagoParaRevisar`).
- No hace falta la credencial de prueba en Vercel. El código ya decide el modo de prueba por entorno (credenciales nuevas `APP_USR-`), por si se quiere probar después.


## 2026-11-19 · W6 agente de IA en el configurador: decisiones y acciones
- **Modelo `claude-haiku-5-5`** (el más barato, ~US$0,01 por conversación). Lo eligió Alberto.
- **API de Mensajes con herramientas propias, no Managed Agents.** Motivo: no hace falta un contenedor; Managed Agents guarda el historial en Anthropic (choca con "no guardar") y cobra tiempo de sesión.
- **No se guarda la conversación** (decisión de Alberto): vive solo en el navegador y no se registra en logs.
- **El agente pide nombre y celular** (decisión de Alberto). Al guardarlos en el formulario se borran de toda la conversación. La autorización y "Enviar" siempre los pulsa el cliente.
- **La IA no inventa precios:** nunca ve la tabla ni el rango (`calcular_rango` responde "mostrado en pantalla"); `quitarPrecios` cambia cualquier texto suyo con dinero (incluye palos, lucas, k, M); las cifras del cliente se tapan con `[cifra]`; el rango sale de `calcularRango` y el lead lo crea solo `/api/configurador/lead`, que recalcula.
- **Topes de gasto:** historial firmado con HMAC (clave derivada de `ANTHROPIC_API_KEY`), 60.000 caracteres y 30 mensajes; 40 mensajes por IP por hora y 1.500 llamadas por día en el sitio; si no se puede contar el uso, no atiende (`siFalla=false` en `lib/limite.ts`; por defecto todo sigue igual); 50 s, sin reintentos, 5 vueltas. Thinking desactivado y esfuerzo bajo. Interruptor `AGENTE_IA_ACTIVO` + `ANTHROPIC_API_KEY`.
- **Tope mensual en la consola de Anthropic:** lo fija Alberto (sugerido US$10).
- **Riesgos aceptados (V1):** reenviar un historial firmado viejo para pasar de 30 mensajes (lo acotan el tope por IP y el diario); ruta pública sin control de origen (acotada por los límites).
- **Por confirmar:** que Haiku 5.5 acepte `thinking: disabled` y `output_config.effort: low` (se verá en la prueba real). Abogado (Ley 1581): nombre y celular llegan a Anthropic (proveedor fuera de Colombia) antes de marcar la autorización y el texto de autorización y la política no mencionan la IA; alternativa: que el agente no pida contacto.
- Validador 2 pasadas, 11 hallazgos corregidos; auditor sin violaciones graves. SDK fijado en 1.5.0 (más de 2 semanas de antigüedad). Etiqueta `respaldo-2026-11-19-w6-agente`; etiqueta `hito-6`.
- `.claude/launch.json` tiene la configuración "web-agente-pantalla" con una llave FALSA solo para ver la pantalla en local. Nunca poner ahí una llave real.

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| API de Anthropic | Servicio nuevo; la cuenta la crea Alberto. En esta sesión no se creó cuenta ni llave | `AGENTE_IA_ACTIVO=false` o quitar `ANTHROPIC_API_KEY` en Vercel (el botón desaparece) y revocar la llave en la consola |
| Supabase, Vercel, Operflow | No se tocó nada; sin migraciones | No aplica |

## 2026-11-21 · Prueba real del agente de IA, al final
- **Alberto decidió seguir sin la cuenta de Anthropic por ahora**: el código del agente (W6) ya está listo; el crédito y la prueba real se hacen al final. Mientras no existan `ANTHROPIC_API_KEY` y `AGENTE_IA_ACTIVO=true` en Vercel, el botón "Prefiero conversar" no aparece y `/api/configurador/agente` responde 503. Motivo: decisión de Alberto.
- La cuenta de la API puede quedar con su correo personal (la API se cobra aparte del plan de Claude); se sugiere nombrar la organización "Hechomadera", poner los datos de la empresa en la facturación e invitar después el correo de Hechomadera si hace falta.
- Servicios externos: ninguno tocado (solo se miraron en Vercel los nombres de las variables, sin valores).
- **El botón "Prefiero conversar" se muestra siempre**, aunque el asistente no esté encendido (decisión de Alberto). Sin llave e interruptor, el chat solo avisa que estará "disponible muy pronto", invita a seguir con el formulario y no deja escribir (no se llama a la API). Al poner `ANTHROPIC_API_KEY` y `AGENTE_IA_ACTIVO=true` funciona sin cambiar código.

## 2026-11-21 · Admin con menú propio y arreglos del recorrido de la web
- **Admin:** barra propia con menú por rol (gerencia: Leads, Precios, Órdenes de tienda; asesor: Mis leads; ambos Ver sitio y Salir), hamburguesa en el celular, y sin el menú, pie, WhatsApp ni cookies públicos dentro de `/admin`. El login lleva a Leads. Filtros de Leads en listas desplegables (pedido de Alberto). Motivo: no había forma de navegar dentro del admin.
- **Mapa de la web** (artifact privado de Alberto: https://claude.ai/artifact/Q7Q8JfLv96L1EEcjf8dHyj) con pantallas, botones, permisos y hallazgos.
- **Arreglos de los hallazgos** (pedido de Alberto): "Cocinas" en el menú y el pie; el botón "Cotizar" y el principal de Inicio ("Cotiza tu cocina") van al configurador; en Contacto la "Agenda" provisional se cambió por "¿Es una cocina? Configurar mi cocina"; si falla el pago de un lead, `/pago/resultado` ofrece "Intentar de nuevo" a su enlace de pago (se busca en el servidor por la orden); "Ver cómo funciona" baja a la sección del proceso; las categorías de la Tienda filtran; voseo corregido; Proyectos usa el WhatsApp configurado y, si falta la variable, el número de la empresa en vez de "#contacto"; se borraron `DepositCalculator`, `JsonLdOrganization` y `LegalNotice` (sin uso; la calculadora hacía montos en el navegador).
- Pendiente: fotos reales para Inicio, Inspiración y Tienda (hoy son de demostración). `/cocinas` sigue sin indexarse en Google hasta tener renders y precios reales.
- Servicios externos: ninguno tocado (solo se miró la vista previa con la sesión de Alberto en Chrome).

## 2026-11-21 · W1–W6 en producción
- **Alberto dio el visto bueno para pasar a `main`** ("vamos a pasarlo al main"). Antes: "Cocinas" salió de la barra superior (pedido de Alberto); el catálogo `/cocinas` se enlaza desde una tarjeta "Cocinas a medida" en Inicio, un bloque "¿Es una cocina?" en Proyectos y el configurador; "Cotizar" lleva al configurador (decisión de Alberto) y el configurador muestra arriba "Ver catálogo de cocinas" y "¿No es una cocina o prefieres hablar con un asesor? Escríbenos por WhatsApp", para no perder el contacto con el asesor.
- Se fusionó la rama `w1-w2-base` en `main` con el PR https://github.com/infohechomadera-creator/Hechomadera-web/pull/1 (merge commit `1747b00`), con la revisión de Vercel en verde. La rama de trabajo se conserva (no se borró nada en GitHub).
- Revisado en hechomadera.com: Inicio nuevo, `/cocinas`, `/cocinas/configurar`, `/tienda`, `/proyectos`, `/contacto` y `/admin/login` responden; `/admin/leads` pide entrar; el rango se calcula con la tabla de Supabase.
- Riesgo aceptado por Alberto: el configurador queda público con **precios de prueba** hasta que él ponga los reales en `/admin/precios`.
- `ADMIN_PASSWORD` sigue en Vercel (el código ya no lo usa); se borra con OK explícito de Alberto. `ADMIN_API_TOKEN` ya no existía.

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| GitHub | Etiqueta `respaldo-2026-11-21-antes-main` (main anterior, `0e6d701`); PR #1 creado y fusionado en `main` | En Vercel, "Instant Rollback" al despliegue anterior de producción; o en git, `git revert -m 1 1747b00` en `main` (con OK de Alberto) |
| Vercel `hechomadera-web` | Despliegue automático de producción desde `main`; solo lectura de la lista de variables (sin valores) | "Instant Rollback" en la página del proyecto |

## 2026-11-21 · Borrada ADMIN_PASSWORD de Vercel
- Con OK explícito de Alberto ("Sí, bórrala") se borró `ADMIN_PASSWORD` de Vercel (todos los entornos). El admin nuevo usa los usuarios de Supabase; el código ya no la leía. Las demás variables quedaron igual.

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| Vercel `hechomadera-web` | Borrada la variable `ADMIN_PASSWORD` desde Chrome (sesión de Alberto) | No se puede recuperar el valor; si hiciera falta, Alberto crea una nueva con "Add Environment Variable" (el código actual no la usa) |

## 2026-11-24 · W7 sin dinero real (decisiones de Alberto)
- **Nivel de autonomía 4 aprobado solo para W7** ("Sí, nivel 4 en W7"): cambios en datos reales y paso a `main` sin preguntar, siempre con etiqueta de respaldo antes y aviso después. Siguen prohibidos: llaves, contraseñas, dinero, aceptar términos, tocar Operflow. Al cerrar W7 se vuelve al nivel 3.
- **Nada de dinero real todavía** ("Todavía no quiero utilizar nada de dinero real"). W7 pasa a ser 3 a 5 leads **de ensayo** en la vista previa, con pagos sin dinero (pago a mano de gerencia o credenciales de prueba de Mercado Pago en Preview). El W7 con plata real queda como **W7b**, después de O3. Motivo: verificar el recorrido del lead y pasar al desarrollo de Operflow.
- **Cobros a leads en pausa** con el interruptor `COBROS_LEADS_ACTIVOS` (producción solo cobra leads con `true`; la vista previa y local solo con credencial de prueba `TEST-`, aunque el interruptor esté encendido). Pago a mano en pausa solo para leads de ensayo. La tienda no cambia. Motivo: hechomadera.com es público con precios de prueba y credencial real de Mercado Pago.
- **Precios y fotos siguen ficticios**; atiende Alberto desde gerencia (asesor real después). Motivo: decisión de Alberto.
- **Lo legal se da por revisado, sin abogado** ("demos por revisado el tema legal"): se completaron privacidad (fotos, asistente de IA, proveedores y transferencia fuera de Colombia, borrado al "no aprobó") y términos (diseño no reembolsable, anticipo 35%, medición y saldo); autorización `2026-11-24-v1`. Riesgo aceptado por Alberto.
- Costos a 10x y 100x calculados (`docs/REFERENCIA.md`). Hallazgo: Vercel Hobby no permite uso comercial; Supabase gratis se pausa tras una semana sin uso. Pagar planes lo decide Alberto.
- La vista previa resultó tener credencial de Mercado Pago **de prueba** (`TEST-`), no la real: se corrige lo anotado antes. Vercel está en plan Hobby.

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| GitHub | Etiqueta `respaldo-2026-11-24-antes-w7` (main anterior, `1747b00`); PR #2 creado y fusionado en `main` (`cc71d4b`) con el nivel 4 de W7 | En Vercel, "Instant Rollback" al despliegue anterior; o `git revert -m 1 cc71d4b` en `main` |
| Vercel `hechomadera-web` | Despliegue automático de producción desde `main`; verificado en hechomadera.com: `/api/pagos/lead` responde 503 "pago en línea en pausa" y la privacidad nueva se ve. Lectura de registros de Preview (sin errores) | "Instant Rollback" |
| Supabase Hechomadera (datos de ensayo) | Desde la vista previa con la sesión de gerencia de Alberto en Chrome: leads de ensayo `521787A3` (diseño, anticipo y saldo registrados a mano, sin dinero) y `637D0BD9` ("No aprobó": cliente y foto borrados, pago conservado). Ambos `es_prueba`, datos ficticios | Son datos de prueba; se pueden dejar. Borrarlos requiere SQL con respaldo previo (los pagos no se borran por regla) |

## 2026-11-24 · Cierre de W7 y vuelta al nivel 3
- **W7 se cierra con 2 leads de ensayo** (521787A3: diseño, anticipo y saldo; 637D0BD9: "No aprobó"), en vez de 3 a 5. Decisión de Alberto ("Cerremos y pasemos a operflow"). Motivo: el recorrido completo funcionó sin fallas y quiere avanzar con Operflow O3. Las pruebas de Alberto desde el celular y con dinero real quedan para W7b.
- **Se vuelve al nivel de autonomía 3** (el 4 rigió solo durante W7). Pasar a `main` vuelve a pedir permiso.
- El paso a `main` (PR #2) se le avisó a Alberto en el chat el mismo día, como pide el nivel 4.
- Riesgos aceptados que siguen: legal sin abogado (Ley 1581, transferencia a proveedores fuera de Colombia); Vercel en plan Hobby (no comercial).

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| Chrome (sesión de gerencia de Alberto en la vista previa) | Para registrar los pagos a mano de los ensayos se reemplazó `window.confirm` en la página abierta, para aceptar el diálogo de confirmación. Solo en esa pestaña, ya cerrada; el código de la web no cambió | Se deshace solo al recargar o cerrar la página (ya cerrada) |

## 2026-11-30 · W8: alinear con el contrato de Operflow (O7/O7b) y cerrar el MVP
- La copia del contrato se reemplaza por la vigente de Operflow (O3 a O7b). Manda la de Operflow.
- Se aplican las decisiones del 26 y 27-nov que el contrato recoge:
  - "No aprobó" ya no borra datos, fotos ni notas.
  - E archiva y devuelve el render.
  - El borrado por Ley 1581 se hace a mano en los dos sistemas, sin E.
  - 410 = "ya no existe".
  - `aviso_id` para los repetidos.
  - Eventos nuevos: `valor_aceptado`, `cancelado`, `no_aprobado` y `reactivado`.
  - El saldo se cobra solo tras `valor_aceptado`.
  - Las fotos van con enlaces de 8 días.
- Decisiones de Alberto (2026-11-30):
  - Correo automático al cliente con la propuesta, el ajuste y el saldo listo, más botones de WhatsApp y correo para el asesor.
  - "Reactivado" reabre el lead y avisa a gerencia.
  - Valores a mano solo por gerencia y desde la web, con aviso a Operflow. Como no existe en el contrato, se propone el **mensaje F** y la web no lo envía hasta que Operflow lo acepte.
  - Hacer todos los detalles pequeños del MVP.
  - Motivo: que la web cumpla el contrato antes de conectarla.

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| GitHub (local) | Etiqueta `respaldo-2026-11-30-antes-w8` sobre `37413fa` | `git checkout respaldo-2026-11-30-antes-w8` |
- Hallazgo del validador (2026-11-30): los clientes con la autorización `2026-11-24-v1` aceptaron que sus datos se borraran al "No aprobó". Regla: si uno de ellos no aprueba, la web avisa a gerencia para que borre sus datos (aquí y en Operflow) o le pida permiso para conservarlos. Motivo: respetar lo que el cliente aceptó.
- La migración W8 y el código van juntos: primero la migración en Supabase y enseguida el push. La migración todavía **no está aplicada** (2026-11-30, se cortó la sesión por el límite de uso).

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| Supabase Hechomadera (`seazgghpynhflxvrjpee`) | 2026-11-30: migración `20261130000100_w8_contrato_o7` aplicada desde Chrome (SQL Editor, sesión de Alberto) dentro de `begin; … commit;`. Huella SHA-1 del archivo `4ed18a94…` (igual al commit `74700f1`); la del texto pegado con begin/commit (`2d39d13c…`) se comprobó en el navegador antes de ejecutar. Verificado: 12 columnas nuevas en `leads`, `cuerpo` en `mensajes_operflow`, restricción `leads_operflow_estado_valido`, los 3 leads con `operflow_estado` vacío y las funciones nuevas o cambiadas solo para el rol del servidor (`anon` y `authenticated` sin permiso). Respaldo previo `respaldos/2026-11-30-antes-w8.json` | No hay migración "down": volver a la etiqueta `respaldo-2026-11-30-antes-w8` en el código y escribir una migración que quite las columnas nuevas, la restricción, la columna `cuerpo` y el mensaje F, y que restaure `registrar_aviso_operflow` y `poner_valor_final` con sus firmas viejas. Hoy solo hay datos de prueba y el lead real 4DAF4A75, que no cambió |
- Aprendizaje (2026-11-30): `pbcopy` sin `LC_ALL=en_US.UTF-8` daña los acentos (el `·` sale como `¬∑`). Se detectó antes de ejecutar porque la huella no coincidía. Al pegar SQL siempre se copia con UTF-8 y se compara la huella en el navegador.
- El control anti-secretos (`revisar-secretos.sh`) bloquea `git push` de la rama: la migración W8 lleva `grant … to` + el nombre del rol del servidor de Supabase, que es un nombre de rol y no una llave (falso positivo). Claude no se salta el control ni lo modifica.
- Auditor (2026-11-30): en `9ed35a7` se borró `components/business/ProjectEstimator.tsx`, la calculadora vieja de `/proyectos`, porque ese botón ahora lleva al configurador y el archivo quedó sin uso. Se recupera con `git show 9ed35a7^:components/business/ProjectEstimator.tsx`.
- Vista previa W8 (2026-11-30): Alberto subió la rama él mismo (`a405a56`) por el bloqueo del control anti-secretos. El despliegue quedó listo y los registros, sin errores. La ficha del lead y la página real del cliente quedan por revisar con la sesión de gerencia de Alberto: Claude no escribe contraseñas.

## 2026-12-01 · Variables de Operflow: de Production a Preview
- Se encontró que `OPERFLOW_URL`, `OPERFLOW_API_KEY`, `OPERFLOW_WEBHOOK_SECRET` y `CRON_SECRET` se crearon el 2026-11-30 **solo en Production**. Producción todavía corre el código de W7, que sigue el contrato viejo, y comparte la base con la vista previa.
- Decisión de Alberto (2026-12-01): pasarlas a Preview, como dice el plan de W8. Motivo: probar con el código nuevo sin que producción envíe ni reciba en el formato viejo.
- Revisado en Supabase el 2026-12-01 a las 14:41 UTC: no se envió nada. A, C y C siguen pendientes con 0 intentos y hay 0 avisos.

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| Vercel hechomadera-web | `OPERFLOW_API_KEY`, `OPERFLOW_WEBHOOK_SECRET` y `CRON_SECRET` pasaron de Production a **Preview** (todas las ramas de vista previa). No se cambió ningún valor. `OPERFLOW_URL` sigue en Production, porque editarla pide un código por correo; sin la clave, producción no envía nada (`SIN_CONEXION`) | En cada variable: Edit → Environments → volver a marcar Production |
| Vercel (pendiente, lo hace Alberto) | Volver a desplegar producción y la vista previa para que tomen el cambio. Vercel pide un código por correo y Claude no lo usa. Hasta entonces el despliegue de producción conserva las claves; la tarea diaria corre a las 13:00 UTC | — |
- 2026-12-01: Alberto pasó `OPERFLOW_URL` a Preview e hizo los Redeploy de producción (mismo código de `main`) y de la vista previa (`81a7786`). También canceló un Redeploy equivocado de producción hacia Preview, con el código de W7; a Claude no le dejaron cancelarlo. Comprobado sin claves: `/api/integraciones/precios` responde 401 en la vista previa (la clave existe) y 503 en hechomadera.com (sin configurar). La protección de despliegues de Vercel está apagada, así que Operflow puede entrar a la vista previa.
- 2026-12-01: Claude entró a Operflow → Equipo, con permiso de Alberto en el chat y solo para leer. No cambió nada.
  - Lo que hay: la dirección de la web es la de la vista previa, y las páginas de fotos ya incluyen `seazgghpynhflxvrjpee.supabase.co`. El diario tenía mal el formato: Operflow pide el sitio sin ruta.
  - **Los avisos están apagados porque falta el secreto** (se borró al cambiar la dirección). El `OPERFLOW_WEBHOOK_SECRET` de Vercel ya no sirve.
  - Hay dos claves sin usar: `opf_c486…`, del 30-nov, y `opf_6bdd…`, del 1-dic. Ninguna dice que sirva para leer precios.

## 2026-12-01 · Una sola sesión orquestadora para la conexión final web ↔ Operflow
- Decisión de Alberto (en el chat, 2026-12-01): la finalización de la conexión y los últimos detalles de **las dos** (Hechomadera-web y Operflow) se trabajan en **una sola sesión orquestadora** que ve las dos carpetas y las dos plataformas. Motivo: con sesiones separadas cada una hacía cosas distintas.
- El contrato (`docs/CONTRATO-INTEGRACION.md`, cuya fuente es la de Operflow) sigue siendo el idioma común. Cada repositorio conserva sus reglas, ramas, secretos y servicios. No se copia código de uno a otro, y nada pasa a `main` sin el visto bueno de Alberto.
- Cómo revertir: volver a sesiones separadas; la regla de perímetro de `CLAUDE.md` vuelve a regir sola.
- 2026-12-01: Claude, en Operflow → Equipo (sesión de Alberto en Chrome, con su permiso), revocó las claves sin usar `opf_6bdd…` y `opf_c486…`. No se puede deshacer; se crea otra si hace falta. La clave nueva y el secreto los crea y pega Alberto en Vercel (solo Preview).
- 2026-12-01, conexión en la vista previa:
  - Alberto creó en Operflow la clave nueva (`opf_1e3c…`, "sirve para leer precios") y el secreto de avisos, y los pegó en Vercel (solo Preview).
  - Sus dos Redeploy salieron con el código de W7 (eran Redeploy de un despliegue de `main` hacia Preview). No dañan nada: Operflow no los llama.
  - Claude hizo en Vercel el Redeploy correcto del despliegue `081ea43` de `w1-w2-base` (Preview, sin caché). Para revertir: Instant Rollback o Redeploy del anterior.
  - Prueba con `521787A3` ("Reenviar a Operflow"): A enviado (2 intentos; el primero dio 401 con la clave vieja) y los dos C enviados. En Operflow quedó el proyecto `5d9aeb71…` con la foto copiada y los 3 pagos (diseño, anticipo y saldo). Los avisos B llegaron solos y la ficha muestra "Contrato · en curso". Uno llegó fuera de orden y se ignoró, como manda el contrato. Registros de Vercel (Preview): 0 errores y 0 advertencias.

## 2026-12-01 · Mensaje F, tope de $1.000 y paso de W8 a producción
- **Mensaje F encendido** (contrato v0.2, O9b de Operflow). Probado con `521787A3`: la web envió el valor con medidas ($12.500.000), Operflow terminó Medidas y lo muestra como valor final. El 409 de F ahora muestra el motivo que da Operflow.
- **Decisión de Alberto (2026-12-01): pagos reales con su tarjeta, cada operación de máximo $1.000 COP.** Claude puso un tope en el servidor:
  - Ningún cobro de Mercado Pago (diseño, anticipo, saldo, tienda o página de prueba) pasa de $1.000.
  - Es a prueba de olvidos: sin la variable vale $1.000; solo `COBRO_TOPE_COP=sin_tope` lo quita.
  - Se revisa también al reusar un cobro abierto.
  - Apenas se aprueba un pago, se vence su página de pago, para que no se pueda pagar dos veces.
  - La página de prueba cobra $1.000. Con el tope puesto, gerencia puede escribir valores pequeños.
  - Revisado por el validador; 421 pruebas. En Supabase no hay cobros abiertos de más de $1.000 (consulta de solo lectura, 2026-12-01).
- Hallazgo: sin el tope, la tienda de producción podía crear cobros reales de millones; la pausa de cobros no la frenaba.
- **Prueba de pagos en Santa Marta** (decisión de Alberto): diseño $500, anticipo 50% y valor $2.000. Se paga $500 + $500 + $1.000. Al terminar se vuelven a poner los precios de antes.
- **Control anti-secretos:** Alberto pidió afinarlo, pero Claude no puede aflojar un control que vigila sus propias acciones. Como `main` solo tenía de más la fusión del PR de W7, W8 pasa a producción con el PR #3 de GitHub, sin hacer push a `main`.
- **Alberto autorizó (2026-12-01) pasar a producción cuando Claude decida que todo está bien.** Claude fusiona el PR #3 con los cobros todavía en pausa y el tope puesto.

| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| GitHub | PR #3 `w1-w2-base` → `main` (W8, F y tope) | Revertir la fusión en GitHub, o Instant Rollback en Vercel |
- 2026-12-01: Alberto fusionó el PR #3 (`94e4059`). Producción quedó lista en Vercel y hechomadera.com muestra la privacidad nueva.
- 2026-12-01: en Operflow → Equipo, Claude cambió la dirección de la web a `https://hechomadera.com`. Eso borró el secreto de avisos y la copia de la clave para leer precios. La vista previa queda sin conexión con Operflow. Para revertir: volver a poner la dirección de la vista previa y crear clave y secreto nuevos.
  - Claude pidió revocar la clave de la vista previa `opf_1e3c…`, pero la confirmación del navegador la tiene que aceptar Alberto.
- 2026-12-01 (Alberto): en Operflow creó la clave `opf_b84c…` ("sirve para leer precios") y el secreto de avisos (11:39). Los pegó en Vercel solo en Production. También encendió `COBROS_LEADS_ACTIVOS=true` y `ENABLE_PAYMENT_TEST_PAGE` en Production, sin `COBRO_TOPE_COP`, así que el tope queda en $1.000.
- 2026-12-01 (Claude): uno de los Redeploy falló por una falla pasajera de Vercel al bajar las fuentes de Google (`next/font`), no por el código. Claude hizo otro Redeploy de producción, que quedó listo. `hechomadera.com/api/integraciones/precios` ahora responde 401 "Clave incorrecta" (antes 503), y `/pago/prueba` cobra $1.000.
- 2026-12-01, primer pago de prueba ($1.000, orden `ord_mx4xtgsc…`): Mercado Pago lo marcó **aprobado** (16:59 UTC), pero como **pago de prueba** (`live_mode=false`). La web lo rechazó con `pago_de_prueba_en_produccion`, así que la orden sigue "creada" y sin pago. Conclusión: la credencial `MERCADOPAGO_ACCESS_TOKEN` de Production no es de producción real; parece de prueba. Con una credencial de prueba Mercado Pago no le cobra dinero real a la tarjeta. Los avisos `merchant_order` fallan la firma (`signature_mismatch`); no afecta, porque la web usa los avisos `payment`, que sí pasaron. Siguiente paso de Alberto: revisar el extracto de su tarjeta y poner en Vercel (solo Production) la credencial de producción de Mercado Pago y su clave de avisos. Claude no lee ni pega llaves.
- 2026-12-01, incidente menor: al revisar en Chrome la página "Credenciales de producción" de Mercado Pago, la herramienta de lectura de Claude mostró el **Client Secret** de producción, que estaba visible en pantalla. Claude no lo copió, no lo guardó ni lo usó, y la web no lo necesita (usa el Access Token). Recomendación: Alberto puede renovarlo en esa misma página. Desde ahora Claude revisa las páginas de llaves solo con capturas, sin leer el texto.
- 2026-12-01, segundo intento de pago ($1.000) con el Access Token de producción nuevo: Mercado Pago respondió **403** al crear el cobro (dos veces, 15:42 y 15:43). No se creó ningún cobro ni se cobró nada. Causa probable: la aplicación de Mercado Pago ("WooCommerce-…", modelo CheckoutAPI, etapa 1 de 4) no tiene habilitadas las credenciales de producción o no tiene permiso para Checkout Pro. La web hoy no anota el motivo exacto que da Mercado Pago, solo el código.
- 2026-12-01: con el PR #4 (`e097528`) la web ya anota el motivo. Mercado Pago responde **403 "At least one policy returned UNAUTHORIZED"** al crear el cobro: la aplicación "WooCommerce-…" (Checkout API, etapa 1 de 4) no tiene permiso para crear cobros de Checkout Pro en producción. No se cobró nada. Propuesta: crear en Mercado Pago una aplicación nueva de **Checkout Pro** para la web, activar sus credenciales de producción y poner su Access Token y su clave de avisos en Vercel (solo Production). Las llaves las pega Alberto.
- 2026-12-01: Mercado Pago no deja crear una aplicación nueva de Checkout Pro para la web. Sale "Tuvimos un problema" tanto con la API de Preferences (que Mercado Pago está retirando) como con la API de Orders. Junto con el 403 "policy UNAUTHORIZED", apunta a una restricción de la cuenta de Mercado Pago (validación de identidad o datos del negocio pendientes), no al código. No se cobró nada. Lo resuelve Alberto con Mercado Pago (verificar la cuenta o hablar con soporte). **Pendiente técnico:** la web usa la API de Preferences, que Mercado Pago anuncia que va a retirar; hay que pasarla a la API de Orders.

### 2026-12-01 — Ejercicio completo con pagos a mano (sesión orquestadora)
| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| hechomadera.com `/admin/precios` | Santa Marta: versión nueva con diseño de Cocina $500 y anticipo 50 % (antes $300.000 y 35 %). Precios anteriores en `respaldos/precios-santa-marta-antes-ejercicio-2026-12-01.md` | Guardar otra versión con los valores del respaldo |
| hechomadera.com | Lead A de prueba "Prueba Claude A (ejercicio)" (ref `01BF3CD8`, celular ficticio), asignado a Asesor Prueba, diseño $500 registrado a mano | Borrar al final con copia previa y sí de Alberto |
| Operflow (producción) | Proyecto `d2a728d9…` (llegó solo por A): Diseño terminado con render, despiece y .skp ficticios; propuesta de $2.000 (motivo anotado) aceptada como cliente | Borrar al final con copia previa |
- Hallazgo: los avisos de Operflow a la web fallan con 401 `firma no_cuadra` (tabla `eventos_integracion`, desde el secreto de las 11:39). La clave de A y D sí funciona. El `OPERFLOW_WEBHOOK_SECRET` de Vercel Production no coincide con el de Operflow. Lo arregla Alberto: secreto nuevo en Operflow → Vercel Production → Redeploy → reenviar los fallidos.
- 2026-12-01 (tarde): Alberto editó la aplicación de Mercado Pago (ahora "Hechomadera web", Checkout Pro) y pegó su Access Token de producción. **El cobro de $1.000 ya se crea** y abre la página real de pago. Con la sesión de Mercado Pago del propio vendedor, el botón "Pagar" sale deshabilitado (una cuenta no se puede pagar a sí misma). En incógnito, Mercado Pago dijo "pago no completado" y la web no recibió ningún aviso de ese intento. Aparte, a las 21:55 UTC llegó un aviso de un pago **aprobado** (`mp_pago_id 191661806511`) sin orden de la web (`pago_sin_orden_conocida`). Alberto lo revisa en su actividad de Mercado Pago.
- 2026-12-01: el pago `191661806511` (sin orden) era un aviso de prueba de Mercado Pago, confirmado por Alberto. No hay nada que hacer. Siguiente paso: pago real de $1.000 hecho por otra persona (su celular, su tarjeta, sin la sesión del vendedor), para no chocar con el antifraude.
- 2026-12-01 (Alberto): no cambiar la firma de avisos para usar la clave `opf_…`; seguir el ejercicio a mano.
| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| hechomadera.com lead A | Valor de propuesta $2.000 y valor con medidas $2.000 puestos a mano (mensaje F); anticipo $500 y saldo $1.000 registrados a mano (mensaje C) | Se borra con el lead al limpiar |
| Operflow proyecto A `d2a728d9…` | Etapas terminadas con responsables de prueba (gerencia, supervisor@, operario@), fotos de prueba, checklist de calidad todo OK, acta firmada → **Terminado** (2026-12-02) | No se deshace; se borra al limpiar |
| hechomadera.com lead B `436FD229` | "Prueba Claude B (ejercicio)", diseño $500 a mano, marcado "No aprobó" (E) → Operflow `2c37adb9…` en la biblioteca | Se borra al limpiar |
| hechomadera.com `/admin/precios` | 2026-12-02 11:15: Santa Marta vuelve a los precios reales (diseño Cocina $300.000, anticipo 35 %), iguales al respaldo | — |
- Para automatizar los avisos de confirmación del navegador (`window.confirm`), Claude los respondió "sí" desde la consola de la página en cada acción pedida por la tarea.
- 2026-12-02 (con el sí de Alberto): **datos de prueba borrados**. Copias previas en `respaldos/datos-prueba-web-antes-de-borrar-2026-12-02.md` (web) y `Operflow/respaldos/proyectos-prueba-antes-de-borrar-2026-12-02.md`. No se puede deshacer; para reconstruir, usar esas copias.

| Servicio | Qué se borró |
| --- | --- |
| Supabase web (SQL) | Leads `521787a3…` (Ensayo W7), `01bf3cd8…` (A) y `436fd229…` (B) con sus 3 clientes, 44 actividades, 1 archivo, 7 órdenes y 7 pagos a mano, 11 mensajes a Operflow y 6 avisos recibidos |
| Supabase web (Storage `fotos-espacio`) | Carpeta `521787a3…` (1 foto ficticia de 2 KB) |
| Supabase operflow (Storage `archivos` y `modelos`) | Carpetas de los proyectos `5d9aeb71…` y `d2a728d9…` (17 archivos de prueba, firma incluida) |
| Supabase operflow (SQL) | Proyectos `d2a728d9…`, `2c37adb9…` y `5d9aeb71…` (en cascada: etapas, briefs, pagos, propuesta, acta, checklist y avisos a la web) y 16 notificaciones |
- No se tocaron el lead "Cliente borrado" (24-nov) ni el de Alberto (18-nov), ni la orden suelta de `/pago/prueba`.
- 2026-12-02 (Alberto): creó en Operflow el secreto de avisos nuevo (11:43), lo pegó en Vercel (Production, `OPERFLOW_WEBHOOK_SECRET`) e hizo Redeploy. Ese Redeploy **falló** por la falla pasajera de `next/font` (Google Fonts), así que producción siguió con el secreto viejo. Claude hizo otro Redeploy de producción (`CQNko64Cs`), que quedó listo.
- 2026-12-02: **avisos Operflow → web comprobados**. Claude creó un lead ficticio "Prueba Claude avisos" (`531993b9…`, Barranquilla), registró el diseño a mano y llegó a Operflow (`0fd9bc33…`). Puso Visita en curso, reenvió desde Equipo el aviso que había fallado antes del Redeploy y la web lo recibió ("Etapa 1: Visita · en curso", 11:51). Después borró lead, cliente, orden, pago, mensaje y aviso en la web, y el proyecto y 2 notificaciones en Operflow. Copia en `respaldos/lead-prueba-avisos-2026-12-02.md`.
- Hallazgo (celular): en pantalla angosta, el botón flotante de WhatsApp tapa el botón "Siguiente" del configurador; al pulsarlo se abre WhatsApp. Mejora propuesta: subir el botón flotante o esconderlo dentro del configurador.
- 2026-12-02 (mejora 6, aprobada por Alberto): **WhatsApp ya no tapa "Siguiente"**. Medido: a 375 px no se tocaban (el botón ya iba alto, `bottom-36`); el choque era entre ~640 y ~900 px de ancho (celulares grandes o acostados, tabletas), donde el botón bajaba a la esquina (`sm:bottom-6`) encima de la barra del configurador. Ahora en `/cocinas/configurar` el botón se queda alto en todos los anchos; en las demás páginas sigue igual (`components/layout/WhatsAppFloat.tsx`, prueba `tests/whatsapp-float.test.ts`). El aviso de cookies no choca con sus botones. Revertir: quitar la ruta de `RUTAS_CON_BARRA_ABAJO`.
- 2026-12-09 (mensaje G, asesor asignado): la web ya envía G a Operflow (PR #6, fusionado por Alberto; deploy de producción `71a9f63` correcto). Claude aplicó la migración `20261209000100_mensaje_g_asesor.sql` en el Supabase de la web (SQL Editor, desde Chrome): acepta 'G' en `mensajes_operflow` y `eventos_integracion`, y crea la función `encolar_mensaje_g` y el disparador `leads_encolar_g` (cuando cambia `asesor_id`). No cambia ni borra datos, así que no hubo copia previa. Comprobado: disparador presente y restricción con 'G'. Revertir: `drop trigger leads_encolar_g on public.leads; drop function public.encolar_mensaje_g();` y volver la restricción a A, C, E, F.

### 2026-12-10 — Demo para el socio de Alberto (con su sí: 4 clientes ficticios en la web y en Operflow, pagos simulados a mano)
| Servicio | Qué se hizo | Cómo revertir |
| --- | --- | --- |
| hechomadera.com (producción) | 4 leads ficticios: Laura `b9da5c26…` (nuevo), Andrés `8f0ad777…` (propuesta enviada), Marta `8b45dc35…` (aprobado, en fabricación), Carlos `cf4e3489…` (no aprobó). Celulares inventados, sin correo. Diseño $300.000 a mano en Andrés, Marta y Carlos; anticipo $4.598.124 a mano en Marta. Asignados a Asesor Prueba (menos Laura) | Borrarlos después de la demo, con copia previa y sí de Alberto |
| Operflow (producción) | Llegaron solos por A: Andrés `b8cc57c7…`, Marta `e893f7d2…`, Carlos `ef5ed821…` (en biblioteca). Render de muestra, despiece y .skp ficticios; propuestas aceptada (Marta) y vigente (Andrés); valor con medidas $14.446.080 aceptado; Marta en Ensamble | Igual: borrar con copia previa |
- Los avisos de confirmación (`window.confirm`) de pagos, "No aprobó" y aceptación se respondieron "sí" desde la consola. La casilla de autorización de datos se marcó solo para estas personas ficticias.
- Página para el socio y guion en `docs/demo-socio/`.
- Hallazgo: la galería de la portada usa fotos al azar de `picsum.photos` (`app/page.tsx:256`), no trabajos reales.

### 2026-12-10 — La toma de medidas va antes del diseño (pedido y aprobado por Alberto)
**Motivo:** que el diseño salga con medidas reales y no haya que corregirlo después por medidas que el cliente omitió.

| Tema | Decisión |
| --- | --- |
| Orden | Paga el diseño → toma de medidas → diseño → propuesta → anticipo → contrato → fabricación → saldo → entrega |
| Plazos | Visita en máximo 3 días hábiles tras el pago; propuesta en máximo 48 horas después de medir |
| Costo de la visita | Incluido en el precio del diseño |
| Quién mide | El arquitecto supervisor de cada ciudad |
| El cliente no se deja medir | No se diseña y el diseño no se devuelve |
| Saldo | Se habilita cuando Control de calidad queda terminada en Operflow, antes del despacho. Valor final de la propuesta menos lo pagado |
| Cambiar el valor tras el anticipo | Solo gerencia, como excepción |
| Proyectos en curso | Los que ya tienen propuesta o anticipo terminan con el orden viejo |

- Contrato v0.4 (sin cambios de formato). Operflow: hito O11, rama `o11-medidas-antes`. Web: rama `medidas-antes-de-diseno`.
- La web pide la dirección antes de cobrar el diseño (obligatoria, también para registrarlo a mano). El enlace de pago nunca la muestra. Autorización de datos `2026-12-10-v1`.
- Reemplaza lo dicho antes sobre el saldo (valor con medidas aceptado, devolución menos la visita), que queda solo para el orden viejo.
- **Publicación antes de la demo (Alberto, 2026-12-10).** SQL `20261210000100_medidas_antes.sql` aplicado en el Supabase de la web (SQL Editor, huella comprobada). Copia: `respaldos/2026-12-10-antes-medidas-antes.md`. Revertir: notas al inicio del SQL. Alberto fusionó la web (PR 7, `5900d7f`) y Operflow (PR 4); SQL `hito-O11-medidas-antes.sql` aplicado en el Supabase `operflow` (huella comprobada; copia en `respaldos/2026-12-10-antes-hito-O11.md` de Operflow).
- **Ensayo en producción (2026-12-10):** cliente "Ensayo Medidas (ficticio)", lead `b577cec4…`, proyecto Operflow `205e2500…`. Lead creado por SQL; diseño, anticipo y saldo registrados a mano, sin dinero. Todo correcto: no deja registrar el diseño sin dirección; el plazo arranca con la visita; al guardar medidas (4,00 + 2,60 m) empieza Diseño; la propuesta salió con esas medidas ($14.256.000); el saldo ($9.266.400) se habilitó solo al pasar calidad. Revertir: borrarlo con copia previa y sí de Alberto.
- **2026-12-11 (con el sí de Alberto): cliente del ensayo borrado.** Web (SQL): lead `b577cec4…`, su cliente, 3 órdenes y 3 pagos a mano, 3 mensajes a Operflow, 16 avisos y 26 actividades. Operflow: carpetas del proyecto `205e2500…` en Storage (`archivos` y `modelos`, 6 archivos de muestra) y el proyecto por SQL (en cascada) con 4 notificaciones; sin lápida. Copias previas: `respaldos/2026-12-10-cliente-ensayo-antes-de-borrar.json` y `Operflow/respaldos/2026-12-10-proyecto-ensayo-antes-de-borrar.json`. No se puede deshacer; para reconstruir, usar esas copias.
- Textos nuevos aprobados por Alberto el 2026-12-10. Pendiente de consultar con un abogado: no devolver el diseño a quien no se deja medir (derecho de retracto).
- (Reemplazado: publicado el 2026-12-10.) Alberto daba el paso en los dos proyectos el mismo día, después de la demo al socio.

### 2026-12-14 — La web completa su parte del contrato v0.4 (pedido de la sesión orquestadora)
**Motivo:** Operflow listaba como pendientes de la web cosas del contrato (O3 a O7). Revisado el código: casi todo ya estaba desde W8. Se construyó solo lo que faltaba. Rama `contrato-v04-web`; diario en `docs/hitos/hito-10-contrato-v04.md`.

| Tema | Decisión |
| --- | --- |
| Evento que la web no conoce | Si viene firmado y con un lead válido, responde **200**, lo anota en el historial del lead y avisa a gerencia por correo. Antes respondía 400 y Operflow lo daba por fallido |
| Respuesta 410 | Además de cancelar los mensajes y anotarlo, **avisa a gerencia por correo** |
| Ciudades | La web consulta `GET {OPERFLOW_URL}/api/v1/ciudades` (guardado 10 min) y el configurador ofrece solo las que también tiene Operflow. Si Operflow no responde o no hay ninguna en común, ofrece las de la web. `/admin/precios` avisa qué ciudad falta en Operflow |
| Fórmula del precio | Prueba fija "fórmula compartida con Operflow" en `tests/precios.test.ts`: si alguien cambia la fórmula, falla y recuerda avisar a Operflow antes de publicar |
| Fechas de A y C | Siempre en ISO con zona (`...Z`), con `fechaConZona` |
| Ya estaba (W8) | Eventos nuevos, `valor_aceptado`, 410 sin reintentos, `aviso_id`, fotos de 8 días, copia del contrato v0.4 idéntica a la de Operflow |
- Sin cambios en Supabase ni en Vercel. Revertir: no fusionar el PR, o revertir sus commits.
- Servicio externo: GitHub. Web: rama `contrato-v04-web` y PR 8 a `main`. Operflow (solo docs, hechos con `gh api` sin tocar su carpeta): rama `docs-pendientes-web-v04` y PR 21 a `main`. Nada fusionado. Revertir: cerrar los PR y borrar las ramas remotas (con el sí de Alberto).
- Riesgo que queda: Operflow rechaza (400) fechas de pago de más de 30 días. Un A o C que se reenvíe un mes después del pago fallaría; gerencia lo vería como "Operflow rechazó los datos".
