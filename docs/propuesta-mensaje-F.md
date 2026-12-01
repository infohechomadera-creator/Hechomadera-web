# Propuesta para el contrato: mensaje F (Web → Operflow) "valor corregido a mano"
> Propuesta de la web, 2026-11-30 (hito W8). **Resuelta el 2026-12-01:** Alberto respondió "sí" a las 3 preguntas de abajo (`final` reemplaza la propuesta y vuelve `propuesta_lista`; `medido` cuenta como aceptado y no vuelve `valor_aceptado`; basta gerencia en la web). Ya está en el contrato v0.2, sección F: esa es la versión que vale. Este archivo queda como historia.

## Por qué
Decisión de Alberto (2026-11-30): **solo gerencia** puede cambiar a mano los valores del proyecto (el valor final de la propuesta o el valor con medidas), y **solo desde la web**. Cada cambio hecho en la web tiene que llegarle a Operflow automáticamente, para que los dos sistemas muestren el mismo valor.

Hoy el contrato solo tiene la vía contraria (Operflow → Web con `propuesta_lista` y `valor_aceptado`). Falta la vía Web → Operflow.

## Qué haría la web (ya está construido y apagado)
- Gerencia escribe el valor nuevo y un motivo obligatorio en la ficha del lead.
- Si el proyecto ya existe en Operflow (A enviado), la web deja en su bandeja un mensaje F. Lo reintenta igual que A, C y E: espera creciente, 12 intentos, botón "Reenviar" y tarea diaria.
- **Hoy el F no sale**: queda "pendiente" con el aviso "Esperando que Operflow acepte el mensaje F". Se enciende en `lib/integracion/salida.ts` (`MENSAJE_F_ACTIVO`) cuando Operflow lo tenga listo.

## Pedido propuesto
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
- `valor`: entero en pesos, mayor que 0.
- `motivo`: lo que escribió gerencia (máximo 300 caracteres, sin datos de contacto).
- `fecha`: cuándo se hizo el cambio en la web, en ISO 8601 con zona horaria.
- `referencia`: única por cambio. Un reintento manda la misma referencia, para que Operflow no lo aplique dos veces.

## Respuestas que la web entiende
- `200` o `201`: aplicado. También `200` si esa `referencia` ya se había aplicado.
- `400`: datos inválidos. La web lo marca fallido y no lo reintenta.
- `404`: no existe el proyecto. La web reintenta.
- `409`: el proyecto está en un estado donde no se puede cambiar el valor (entregado, archivado o cancelado). La web lo marca fallido y gerencia lo revisa.
- `410`: el proyecto se eliminó por la Ley 1581. La web lo cancela y no reintenta.
- `401`, `429` y `5xx`: la web reintenta.

## Preguntas para Operflow
1. Cuando llega un `final`, ¿se reemplaza el valor de la propuesta vigente o se crea una propuesta nueva? Si es nueva, ¿Operflow manda otra vez `propuesta_lista`?
2. Cuando llega un `medido`, ¿cuenta como un ajuste ya aceptado o hay que preguntarle al cliente? Si cuenta como aceptado, ¿Operflow manda `valor_aceptado`? Ojo: la web ya cobra el saldo con su propio valor a mano. Conviene que Operflow **no** vuelva a mandar `valor_aceptado` por un cambio que salió de la web.
3. ¿Hace falta que gerencia de Operflow lo apruebe, o basta con que venga de la web? Alberto decidió que el valor a mano lo autoriza gerencia en la web.
