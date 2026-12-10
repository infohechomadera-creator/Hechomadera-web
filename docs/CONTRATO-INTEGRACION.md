# Contrato de integración: Web Hechomadera ↔ Operflow (v0.4 · 2026-12-10)

> **Dónde va:** el original vive en el repositorio de **Operflow** (`docs/CONTRATO-INTEGRACION.md`). La web guarda una copia de solo lectura en `docs/CONTRATO-INTEGRACION.md`. Si cambia, se cambia primero en Operflow y se copia a la web.
> **Estado:** mensajes A y C construidos en el hito O3 (2026-11-24), más la consulta de ciudades. D construido en el hito O5 (2026-11-26). B y E en O6 (2026-11-26); eventos de medidas, render y cancelación en O7 (2026-11-27). **F (valor corregido a mano desde la web) en O9b (2026-12-01). G (asesor asignado) en O10b (2026-12-02); falta la parte de la web.**

> **Orden nuevo (v0.4, aprobado por Alberto el 2026-12-10).** El equipo mide en la casa del cliente **antes** de diseñar: pago del diseño → Toma de medidas → Diseño → Propuesta → anticipo → Contrato → producción → saldo → entrega.
> - No cambia el formato de ningún mensaje. Cambian el momento en que se mide y cuándo se cobra el saldo.
> - **Plazos:** 3 días hábiles para ir a medir, desde el pago del diseño; 48 horas para la propuesta, desde que se midió.
> - **Propuesta:** su `valor_final` ya sale con medidas reales. En estos proyectos Operflow **no** manda `valor_ajustado`, `valor_aceptado` ni `cancelado_tras_medicion`.
> - **Saldo:** valor final vigente menos lo pagado. La web lo habilita cuando llega `etapa_cambiada` con `datos.etapa_clave = "calidad"` y `estado = "terminada"`.
> - **Excepción:** gerencia puede cambiar el valor después del anticipo, solo desde la web (mensaje F, tipo `medido`).
> - **Proyectos con el orden viejo:** los que ya tenían propuesta o anticipo al aplicar O11 siguen como antes (medidas después del anticipo; `valor_aceptado` habilita el saldo). Lo que dice este contrato sobre ese flujo queda solo para ellos.

## 1. Reparto de responsabilidades

| Vive en la **web** | Vive en **Operflow** |
| --- | --- |
| Leads, clientes y CRM (seguimiento comercial) | Proyectos aprobados para diseñar y producir |
| Configurador, catálogo, rango de precio y **tabla de precios por ciudad** (única fuente) | Diseño, cotización final, propuesta, etapas, calidad y entrega |
| Cobros con Mercado Pago (anticipos y pagos) | Registro de que un pago llegó (no cobra en el Momento 1) |

**Regla:** cada dato tiene un solo dueño. La web no guarda etapas de producción; Operflow no guarda el historial comercial del lead.

## 2. Los 7 mensajes del Momento 1

### A. Web → Operflow: "crear proyecto con brief"
**Qué lo dispara (decidido 2026-11-17):** el **pago del diseño** confirmado por Mercado Pago. Es la única puerta de entrada. Se envía automáticamente desde el webhook de pagos de la web, sin que nadie oprima un botón. Si el pago no se confirma, no se envía nada.

- El diseño tiene un **precio fijo por producto**, editable en la tabla de precios de la web: cocina $300.000, closet $150.000, mueble de baño $150.000, centro de entretenimiento $200.000, puerta $100.000 y escritorio $100.000 (COP). En el Momento 1 solo aplica cocina.
- El valor del diseño se descuenta **del anticipo** si el cliente aprueba: anticipo = 35% del valor final − valor del diseño.
- El anticipo del 35% **no** se paga al entrar; se paga cuando el cliente aprueba el diseño (mensaje C).

`POST {OPERFLOW_URL}/api/v1/proyectos`

```json
{
  "id_externo": "lead_8f2c...",          
  "producto": "cocina",
  "ciudad": "Santa Marta",
  "cliente": { "nombre": "", "telefono": "", "email": "", "direccion": "" },
  "asesor_email": "asesor@hechomadera.com",
  "configuracion": {
    "forma": "L",                         
    "diseno_base": "D3",                  
    "colores": { "cuerpos": "", "frentes": "" },
    "herrajes": "estandar",              
    "electrodomesticos": ["estufa", "nevera", "campana"],
    "medidas_aprox_mm": { "pared_a": 3200, "pared_b": 2400, "alto": 2400 },
    "notas_cliente": ""
  },
  "rango_precio": { "min": 0, "max": 0, "moneda": "COP" },
  "archivos": [{ "tipo": "foto_espacio", "url": "https://...firmada" }],
  "pago_diseno": { "valor": 300000, "moneda": "COP", "referencia": "mp_...", "fecha": "..." }
}
```

**Construido en O3 (2026-11-24).** Reglas de los campos:
- `id_externo`: obligatorio; letras, números y `_ . : -` (máximo 120).
- `ciudad` (decidido por Alberto 2026-11-24): **obligatoria** y debe ser una ciudad activa del negocio (sin importar tildes ni mayúsculas). La web debe ofrecer solo esas: las consulta con `GET {OPERFLOW_URL}/api/v1/ciudades` → `{ "ciudades": ["Barranquilla", "Santa Marta"] }`. Otra ciudad o ninguna = `400`.
- `cliente.nombre` y `cliente.telefono` obligatorios (celular colombiano; se aceptan espacios y `+57`). `email` y `direccion` opcionales; solo los ve gerencia o el jefe de la ciudad (igual que `rango_precio` y `asesor_email`). Desde v0.4 la web **envía `direccion`** (la pide antes de pagar el diseño) y quien va a medir ve el celular y la dirección mientras falte medir.
- `configuracion`: la ve todo el que trabaja en el proyecto (también carpintero e instalador). **No debe llevar datos de contacto** (teléfonos, direcciones) ni en `notas_cliente`.
- `asesor_email`: si es el correo de un asesor del equipo, el proyecto queda a su nombre (lo ve en Operflow).
- `archivos`: máximo 20, solo enlaces `https`. Operflow guarda el enlace y, justo después de responder, copia cada foto a la etapa Diseño (desde O4). Solo copia enlaces de las páginas que el negocio permitió en *Equipo → Conexión con tu web* (la página exacta o una subpágina suya). Si la página no está permitida, el proyecto entra igual y la foto queda "no copiada". Los enlaces deben durar al menos 7 días (si falla, se reintenta al reenviar el proyecto o cuando gerencia toca "Copiar otra vez").
- `pago_diseno`: obligatorio (`valor` entero > 0 en pesos, sin centavos; `moneda` COP; `referencia`). Desde `fecha` (o desde la llegada, si no viene) cuentan los 3 días hábiles para ir a medir; las 48 h de la propuesta cuentan desde la medición (v0.4).
- **Fechas** (aquí y en pagos): ISO 8601 **con zona horaria** (`2026-11-17T18:00:00-05:00` o `...Z`) y de los últimos 30 días. Otra cosa = `400`.
- El proyecto llega con las 15 etapas y **Diseño sin responsable**: lo asigna gerencia o el jefe de la ciudad (decidido 2026-11-24). Gerencia y el jefe reciben un aviso dentro de la app (en O3 no llega al celular).

Respuestas:
- `201`: `{ "proyecto_id": "...", "url": "..." }`.
- `200`: si ese `id_externo` ya existía en el negocio, devuelve el mismo proyecto. Así no se crean duplicados si la web reintenta.
- `400`: datos inválidos: `{ "error": "...", "errores": [{ "campo": "ciudad", "mensaje": "..." }] }`.
- `401`: clave incorrecta o revocada.
- `409`: la `referencia` del pago ya está registrada en otro pago.
- `413`: cuerpo de más de 50 KB. `429`: más de 60 solicitudes por minuto con esa clave. `500`: error inesperado; se puede reintentar.

### B. Operflow → Web: "aviso de cambio"
Operflow avisa a la web cuando un proyecto cambia de etapa, para que el CRM muestre el estado sin entrar a Operflow.

`POST {WEB_URL}/api/integraciones/operflow`

```json
{
  "evento": "etapa_cambiada",            
  "id_externo": "lead_8f2c...",
  "proyecto_id": "...",
  "etapa": "propuesta",
  "estado": "lista",
  "fecha": "2026-11-17T18:00:00-05:00",
  "datos": { "url_propuesta": "https://...", "valor_final": 0 }
}
```

Eventos del Momento 1: `etapa_cambiada`, `propuesta_lista`, `valor_ajustado` (tras confirmar medidas), `entregado`, `cancelado_tras_medicion`.

**Construido en O6 (2026-11-26).** Cómo lo envía Operflow:
- Solo de proyectos que llegaron de la web (con `id_externo`) y solo si gerencia guardó en *Equipo* la dirección de la web y creó el **secreto de los avisos** (se ve una vez; la web lo guarda en Vercel como `OPERFLOW_WEBHOOK_SECRET`). Cada negocio tiene el suyo. Si gerencia cambia la dirección de la web, el secreto se borra y hay que crear otro.
- **Firma (formato que propuso la web, confirmado):** encabezado `X-Operflow-Firma: t=<segundos unix>,v1=<hex de HMAC-SHA256>`, firmando `${t}.${cuerpo exacto}`. La web rechaza firmas de más de 5 minutos.
- Eventos de O6 (los de O7 van más abajo): `etapa_cambiada` (cada cambio de estado de una etapa; `etapa` = nombre, `estado` = pendiente, en_curso o terminada, `datos.etapa_clave` y `datos.orden`), `propuesta_lista` (`datos.url_propuesta`, `datos.valor_final`, `datos.vence_en`) y `entregado` (proyecto terminado). `valor_ajustado` y `cancelado_tras_medicion` llegaron en O7 (ver abajo).
- Cada aviso trae `aviso_id` propio (así dos cambios iguales no se confunden con un reintento). No lleva nombre, celular ni correo del cliente.
- Se envían al momento, sin seguir redirecciones, solo por https y nunca a direcciones internas. Si la web no responde o responde 429 o 5xx, se reintenta (1 min, 5 min, 30 min, 2 h, 12 h; máximo 8 veces y 7 días). Si responde 400, 401, 403, 404, 410 o 413, se da por fallido; gerencia puede reenviarlos desde *Equipo*. Hay además un reintento diario (Vercel Cron).

Si tras medir el cliente no acepta el valor ajustado, Operflow cierra el proyecto como cancelado y avisa a la web. La web gestiona la devolución en Mercado Pago: el anticipo menos el costo de la visita de medición; el diseño no se devuelve.

**Construido en O7 (2026-11-27).** Eventos nuevos y cambios (las rutas internas llegan como enlaces completos `url_...`):
- `propuesta_lista` suma `datos.anticipo` (pesos: % del valor menos lo pagado por el diseño), `datos.anticipo_pct`, `datos.url_render` (enlace al render, 90 días; `null` si Diseño no tiene render) y `datos.render_vence_en`. La web se lo muestra al cliente y se lo envía por WhatsApp o correo.
- **Quién pone el valor con medidas (decidido por Alberto 2026-11-27): Operflow.** En "Rectificación de medidas" se suben fotos y se escriben las medidas finales; Operflow recalcula con las mismas opciones y precios de la propuesta aceptada (o a mano si la propuesta fue a mano). **Gerencia siempre aprueba** el valor. El cliente responde por un enlace (como la propuesta).
- `valor_ajustado`: cuando gerencia aprueba. `estado` = `por_responder` o `aceptado` (si el valor no cambió, queda aceptado sin preguntar). `datos`: `ajuste_id`, `url_ajuste` (enlace para que el cliente acepte o no; `null` si no cambió), `valor_anterior`, `valor_final`, `pagado` (todo lo pagado), `saldo` (= valor final − pagado; negativo si pagó de más), `vence_en` (15 días), `sin_cambio`, `medidas_mm`. La web se lo envía al cliente. **No cobra todavía**: espera `valor_aceptado`. Si llegan varios, manda el de `fecha` más reciente (cada uno trae su `ajuste_id`).
- `valor_aceptado` (O7b): el cliente aceptó (o el valor no cambió). `datos`: `ajuste_id`, `valor_final`, `pagado`, `saldo`, `sin_cambio`. **Con este evento la web cobra el saldo.**
- Cuando el cliente acepta, llega `etapa_cambiada` con `datos.etapa_clave = "medidas"` y `estado = "terminada"`; la producción sigue.
- `cancelado_tras_medicion`: el cliente no aceptó y **gerencia confirmó** la cancelación (O7b, decisión de Alberto: "No acepto" solo no cancela; gerencia confirma o arma otro valor). `datos`: `valor_ajustado`, `valor_anterior`, `pagado`. La web gestiona la devolución.
- `cancelado`: gerencia canceló el proyecto a mano. `datos.pagado`.
- `entregado` (desde O8, 2026-11-27): llega solo cuando el cliente firma el acta de entrega en el celular del instalador, con el saldo ya pagado. El acta queda guardada en Operflow; no se le envía nada al cliente.
- `no_aprobado`: el proyecto pasó a la biblioteca (desde la app o por el mensaje E). `datos.desde` (`app` o `web`), `datos.url_render` y `datos.render_vence_en`. El asesor le envía el render al cliente desde la web. Si gerencia lo reactiva, ese enlace se apaga.
- `reactivado` (O7b): el proyecto vuelve a estar en curso (desde la biblioteca o reabierto). `datos.antes` = estado anterior. Si la web estaba gestionando una devolución, debe revisarla.

### C. Web → Operflow: "pago registrado"
Se envía cuando Mercado Pago confirma un pago posterior al diseño:
- **Anticipo:** cuando el cliente aprueba la propuesta (35% del valor final menos el diseño ya pagado). Con esto empieza la producción.
- **Saldo:** valor final vigente menos todo lo pagado. Se cobra cuando Control de calidad queda terminada (v0.4). En los proyectos con el orden viejo, con el valor recalculado después de confirmar medidas.
`POST {OPERFLOW_URL}/api/v1/proyectos/{id_externo}/pagos`

```json
{ "tipo": "anticipo | saldo", "valor": 0, "moneda": "COP", "referencia": "mp_...", "fecha": "..." }
```

Respuestas (construido en O3): `201` registrado; `200` si esa `referencia` ya estaba con el mismo proyecto, tipo y valor (reintento); `400`; `401`; `404` si no hay proyecto con ese `id_externo` en el negocio de la clave; `409` si la referencia ya se usó en otro pago; `429`.

Operflow lo registra (y avisa a gerencia y al jefe de la ciudad, también al celular desde O6).

**Construido en O6 (2026-11-26):** hay una etapa nueva **"Aprobación y anticipo"** justo después de Propuesta. Un pago de tipo `anticipo` termina Propuesta y "Aprobación y anticipo" y pone en curso la siguiente (Contrato). Nadie la cierra a mano, y las etapas que van después no pueden empezar sin el anticipo. Gerencia puede anotar pagos a mano (transferencia, efectivo) en cualquier proyecto; cuentan igual. Si el `id_externo` se eliminó a pedido del cliente, la API responde `410`. El cobro lo hace la web, no Operflow. Operflow muestra en el proyecto cuánto se ha pagado y cuánto falta, con el diseño ya descontado.

### D. Operflow → Web: "consultar precios" (solo lectura)
La tabla de precios por ciudad vive en la web (decidido 2026-11-17). Operflow la consulta para armar la cotización final; no guarda su propia copia editable.

`GET {WEB_URL}/api/integraciones/precios?ciudad=Santa%20Marta`

Respuesta: los precios vigentes de esa ciudad (metro lineal por diseño base, adicionales por color, nivel de herrajes e isla), con su fecha de vigencia.
- Usa la misma clave entre servidores (`Authorization: Bearer ...`).
- En cada cotización final, Operflow guarda los precios que usó. Así, si la tabla cambia después, la cotización no se mueve.

**Construido en O5 (2026-11-26).** Cómo lo usa Operflow:
- Gerencia escribe en *Equipo* la dirección de la web (`https://...`, sin ruta). Operflow pide `{web}/api/integraciones/precios?ciudad=<ciudad del proyecto>` solo desde el servidor, sin seguir redirecciones ni ir a direcciones internas, con 8 s de espera, y guarda la respuesta 5 minutos.
- La clave que manda es la clave del negocio que la web tiene en `OPERFLOW_API_KEY`. Por eso, desde O5, al crear una clave Operflow guarda también una copia cifrada (la llave está en Vercel de Operflow, no en la base). Las claves creadas antes de O5 no sirven para leer precios. Si gerencia cambia la dirección de la web, las copias cifradas se borran y hay que crear una clave nueva.
- Usa de la respuesta: `ciudad`, `moneda`, `vigente_desde`, `version_id`, `metro_lineal` (D1 a D5), `isla_metro_lineal`, `colores`, `herrajes` y `anticipo_pct`. Calcula el valor sugerido con la misma fórmula de la web (`lib/precios/calcular.ts`): metros × precio del diseño + metros de isla × precio de isla, por (1 + recargo de color) y (1 + recargo de herrajes). **Si la web cambia la fórmula, hay que avisar a Operflow.**
- Solo para cocinas que llegaron desde la web. Si el valor final no es el sugerido y no lo pone gerencia, la propuesta espera la aprobación de gerencia.
- Anticipo que ve el cliente = `anticipo_pct` % del valor final − lo pagado por el diseño (nunca negativo).

### E. Web → Operflow: "cliente no aprobó: entregar y archivar"
> **Construido en O6 (2026-11-26). Reemplaza lo de abajo sobre borrado.**
> - La web sigue llamando `POST {OPERFLOW_URL}/api/v1/proyectos/{id_externo}/eliminar` (cuerpo vacío), pero Operflow **no borra nada**: el proyecto pasa a la **biblioteca de clientes** (estado "No aprobado"), que solo ve gerencia y desde donde se puede reactivar. La propuesta del cliente se apaga.
> - Respuestas: `200 {"proyecto_id", "archivado": true}` (también si ya estaba archivado); `200 {"archivado": false}` si el proyecto ya estaba terminado o cancelado (no se toca); `401`; `404` si no existe en el negocio de la clave (la web lo toma como hecho); `429`.
> - **Eliminar a pedido del cliente (Ley 1581):** solo gerencia, desde la biblioteca o (desde O7b) en un proyecto cancelado, escribiendo ELIMINAR. Borra el proyecto, sus archivos, brief, pagos, propuestas y avisos. Queda un registro sin datos personales (producto, ciudad, mes, total pagado) y una "lápida" del `id_externo`: si la web lo vuelve a enviar, crear y pagos responden `410`. La web debe borrar también sus propios datos del lead.
> - **Desde O7 (2026-11-27):** la respuesta `archivado: true` trae también `url_render`: enlace al render para el cliente, de 90 días (`null` si Diseño no tiene render). Repetir el mensaje da el mismo enlace mientras le queden más de 30 días; si le quedan menos, da uno nuevo de 90 días. Se apaga si gerencia reactiva el proyecto.

Si el cliente no aprueba el diseño, no se le devuelve el pago. **El diseño es suyo**, Hechomadera garantiza que no lo usará y se borran sus datos (decidido 2026-11-17).

1. El cliente recibe **solo el render** (decidido 2026-11-17). Operflow lo entrega a la web y la web se lo envía al cliente por enlace. No se entregan planos, despiece ni `.skp`.
2. El asesor marca el lead como "no aprobó" en el CRM. La web envía:

   `POST {OPERFLOW_URL}/api/v1/proyectos/{id_externo}/eliminar`

3. Operflow borra los archivos del diseño (render, despiece y `.skp`), las fotos y los datos personales.
   - Solo conserva un registro anónimo: producto, ciudad, fecha y valor pagado, para métricas.
   - Responde con la confirmación del borrado.
4. La web borra los datos personales del lead y conserva solo lo que la ley obliga a guardar del pago (factura y registro contable).

### F. Web → Operflow: "valor corregido a mano"
> **Decidido por Alberto el 2026-12-01** (propuesta de la web del 2026-11-30, `docs/propuesta-mensaje-F.md` de la web). Construido en O9b (`supabase/hito-O9b-mensaje-f.sql`).

**Por qué:** solo gerencia puede cambiar a mano el valor del proyecto, y solo desde la web. Cada cambio llega a Operflow para que los dos muestren el mismo valor.

`POST {OPERFLOW_URL}/api/v1/proyectos/{id_externo}/valor`, con la misma clave (`Authorization: Bearer ...`).

```json
{
  "tipo": "final",
  "valor": 21000000,
  "moneda": "COP",
  "motivo": "Descuento acordado con el cliente",
  "fecha": "2026-11-30T15:00:00Z",
  "referencia": "valor_123"
}
```

- `tipo`: `final` (valor de la propuesta, antes del anticipo) o `medido` (valor con medidas, después del anticipo).
- `valor`: entero en pesos, mayor que 0. `moneda`: `COP`.
- `motivo`: lo que escribió gerencia (3 a 300 caracteres, sin datos de contacto).
- `fecha`: cuándo se hizo el cambio en la web (ISO 8601 con zona horaria).
- `referencia`: única por cambio. Un reintento manda la misma; Operflow no lo aplica dos veces.

**Qué hace Operflow (respuestas de Alberto, 2026-12-01):**
1. `final` (solo si aún no llega el anticipo):
   - Si el cliente todavía no aceptó la propuesta, Operflow la reemplaza por una igual con el valor nuevo, ya lista. La web recibe otra vez `propuesta_lista` con el valor, el anticipo y un enlace nuevo (el anterior se apaga).
   - Si el cliente ya la aceptó, solo cambia su valor. No se manda `propuesta_lista`.
   - Si Operflow todavía no armó ninguna propuesta, responde `409`: gerencia la arma primero en Operflow.
2. `medido` (solo con el anticipo pagado): queda como **valor con medidas ya aceptado** (autorizado por gerencia en la web). Si había un ajuste esperando al cliente, se apaga. La etapa Medidas se termina y la producción sigue (eso sí llega como `etapa_cambiada`). Operflow **no** manda `valor_ajustado` ni `valor_aceptado` por este cambio: la web ya cobra el saldo con su propio valor. Un segundo `medido` corrige ese mismo valor. **Desde v0.4**, en los proyectos que se miden antes de diseñar, `medido` es solo la excepción de gerencia: cambia el valor final, pero no da la medición por hecha ni mueve etapas.
3. No hace falta aprobación de gerencia en Operflow: basta con que venga de la web. Gerencia de Operflow recibe un aviso en la app y ve cada cambio con su motivo.

**Respuestas:**
- `200` o `201`: aplicado. También `200` si esa `referencia` ya se había aplicado.
- `400`: datos inválidos (no se reintenta).
- `404`: no existe el proyecto (la web reintenta).
- `409`: no se puede aplicar: el proyecto está entregado, archivado o cancelado; el `tipo` no cuadra (`final` con anticipo o `medido` sin anticipo); no hay propuesta; o la `referencia` ya se usó en otro cambio. Trae `errores` con el motivo. La web lo marca fallido y gerencia lo revisa.
- `410`: el proyecto se eliminó por la Ley 1581 (no se reintenta).
- `401`, `429` y `5xx`: la web reintenta.

### G. Web → Operflow: "asesor asignado"
> **Decidido por Alberto el 2026-12-02** (el asesor de la web es el mismo de Operflow). Construido en O10b (`supabase/hito-O10b-asesor-recalcular.sql`). **Falta la parte de la web.**

**Por qué:** el mensaje A solo trae el asesor si ya estaba asignado al pagar el diseño. Si la web lo asigna o lo cambia después, Operflow no se enteraba y el asesor nunca veía el proyecto.

`POST {OPERFLOW_URL}/api/v1/proyectos/{id_externo}/asesor`, con la misma clave (`Authorization: Bearer ...`).

```json
{ "asesor_email": "asesor@hechomadera.com" }
```

- La web lo envía **cada vez que asigna o cambia el asesor** de un lead que ya está en Operflow (ya pagó el diseño). No hace falta enviarlo al crear: eso ya va en `asesor_email` del mensaje A.
- `asesor_email`: el correo con el que el asesor entra a Operflow. `null` quita el asesor.
- Reenviarlo igual no hace daño: Operflow no cambia nada ni avisa otra vez.

**Qué hace Operflow:** el proyecto queda a nombre de ese asesor (lo ve en Operflow con sus datos de venta) y el asesor anterior deja de verlo. Al asesor le llega un aviso al celular ("Te asignaron un proyecto de la web"), también cuando el proyecto llega con asesor en el mensaje A. Sirve en cualquier estado del proyecto; en la biblioteca solo lo ve gerencia.

**Respuestas:**
- `200`: aplicado (o ya estaba así). Trae `proyecto_id` y `asesor_asignado` (`true` o `false`).
- `400`: falta `asesor_email`, no es texto ni `null`, o no es un correo (no se reintenta).
- `404`: no existe el proyecto (la web reintenta).
- `409`: ese correo no es de un asesor del equipo en Operflow. No cambia nada. Trae `errores`; gerencia invita al asesor en *Equipo* con ese correo y la web lo reenvía.
- `410`: el proyecto se eliminó por la Ley 1581 (no se reintenta).
- `401`, `429` y `5xx`: la web reintenta.

## 3. Seguridad (obligatorio)

- **Solo de servidor a servidor.** El navegador del cliente nunca llama a Operflow.
- **Clave por negocio:** gerencia la crea en *Equipo → Conexión con tu web* (formato `opf_` + 64 letras; se ve una sola vez). Operflow guarda su huella (sha256) y, desde O5, una copia cifrada para leer los precios de la web (mensaje D). La web la guarda en Vercel como `OPERFLOW_API_KEY` y la envía en `Authorization: Bearer ...`. Se revoca desde la misma pantalla, sin tocar código. El negocio sale siempre de la clave, nunca del cuerpo.
- **Avisos firmados:** los mensajes de Operflow a la web llevan una firma (HMAC) con un secreto compartido (`OPERFLOW_WEBHOOK_SECRET`). La web rechaza lo que no venga firmado.
- **Fotos:** la web envía enlaces `https` que duren **al menos 7 días**. Operflow las copia a su propio almacenamiento (O4), solo desde las páginas permitidas por cada negocio, sin seguir redirecciones a otras páginas ni a direcciones internas, de máximo 15 MB, y las guarda como JPG. La web debe darle a gerencia la dirección exacta donde guarda las fotos (ej.: `abcd.supabase.co`).
- **Datos mínimos:** a Operflow solo va lo necesario para diseñar, producir e instalar. El historial comercial se queda en la web.
- **Consentimiento (Ley 1581):** el configurador pide autorización de tratamiento de datos antes de guardar el lead.
- **Límites:** máximo de solicitudes por minuto por clave y registro de cada llamada (sin datos sensibles).

## 3b. Varios negocios (decidido 2026-11-24)
Cada negocio de Operflow tiene su propia clave, su propio secreto de firma y su propia web. Un negocio nunca ve ni recibe datos de otro. Un negocio sin web usa Operflow solo con proyectos manuales. Todo proyecto guarda `origen` (manual o web).

## 4. Para después (Momento 2, no construir ahora)
- Que otros carpinteros (clientes comerciales de Operflow) usen esta misma API con su propia clave.

## 5. Decisiones abiertas
Ninguna. Las del 2026-11-17 están cerradas, y las del 2026-11-26 (tras el mapa conjunto) se decidieron así. **La parte de Operflow quedó construida en O7 (2026-11-27)** (propuesta con anticipo y render, render al archivar, eventos `no_aprobado` y `cancelado`, valor con medidas). **Falta la parte de la web:**
- **"No aprobó":** la web y Operflow **guardan** los datos (la web deja de borrarlos y ajusta su política de privacidad). Solo se borran si el cliente lo pide.
- **Borrado a pedido (Ley 1581):** gerencia lo hace **a mano en los dos sistemas**. No hay mensaje entre ellos.
- **Propuesta al cliente:** cuando está lista, Operflow manda en `propuesta_lista` (mensaje B) el total, el anticipo y un enlace al render. La web lo muestra y lo envía al cliente por WhatsApp o correo.
- **Render al cliente que no aprueba:** al archivar, Operflow le pasa a la web un enlace al render. El asesor lo envía desde la web con un botón de correo o WhatsApp.
- **Ajustes técnicos:**
  - la web trata el 410 como "ya no existe";
  - usa `aviso_id` para reconocer avisos repetidos;
  - acepta `etapa_clave` y `orden`;
  - el mensaje B suma los eventos `no_aprobado` y `cancelado`.
- **Valor con medidas (decidido 2026-11-27):** lo calcula Operflow, lo aprueba siempre gerencia y el cliente lo acepta por enlace (ver mensaje B). La web lo recibe en `valor_ajustado` y cobra el saldo solo con `valor_aceptado` (O7b). Si gerencia corrige el valor en la web, va por el mensaje F.
- **Por decidir más adelante:** si se avisan las devoluciones y si basta un color para cuerpos y frentes.