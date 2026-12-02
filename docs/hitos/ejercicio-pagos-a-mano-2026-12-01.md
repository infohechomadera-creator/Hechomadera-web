# Ejercicio completo en producción con pagos a mano (1 y 2 de diciembre de 2026)

**Resultado:** el lead A fue de punta a punta: web → pago del diseño a mano → Operflow → Diseño con render → propuesta con precios de la web → anticipo → medidas y valor → saldo → producción → acta firmada (proyecto **Terminado**). El lead B quedó en "No aprobó" y Operflow lo archivó en la biblioteca. Se cobró $500 + $500 + $1.000, todo simulado a mano y sin dinero real. Los precios de Santa Marta ya volvieron a los reales.

- Lead A: `01BF3CD8` → Operflow `d2a728d9…`. Lead B: `436FD229` → Operflow `2c37adb9…`.
- Lo probé con la cuenta de gerencia y como cliente (enlaces públicos). Los demás roles los revisé en el código (no tengo sus contraseñas).

## Falla grave (bloquea el flujo automático)
- **Los avisos de Operflow a la web fallan con 401 `firma no_cuadra`** desde el secreto del 1-dic, 11:39. Ya van 24 fallidos. Por eso la web no supo de la propuesta, del valor con medidas ni de la entrega: gerencia tuvo que poner a mano los valores ($2.000), y el lead A sigue "Aprobado" en la web aunque en Operflow ya esté entregado. La web → Operflow (A, C, D, E, F) sí funciona.
  - Arreglo pendiente (decisión de Alberto, 2026-12-01: no cambiar a firmar con la clave): volver a pegar el secreto con cuidado. Mejora barata: que la web quite espacios y saltos de línea del secreto al leerlo (hoy no lo hace, `lib/integracion/firma.ts`).

## Por persona

**Cliente**
- Bien: el configurador es claro, da el rango al instante y la propuesta muestra valor, lo pagado y el anticipo. El acta pide confirmar en la misma página.
- Fallas: el botón "Pagar el diseño" no dice cuánto cuesta. La propuesta se abre en `operflow-ten.vercel.app`, no en hechomadera.com. El render aparece con el nombre del archivo ("Ver og-image.jpg"). Al aceptar la propuesta no le dicen cómo pagar el anticipo.

**Asesor**
- En la web ve sus leads, el estado en Operflow y los enlaces; no registra pagos (bien).
- Fallas: no le llega aviso cuando le asignan un lead. En Operflow solo ve el proyecto si ya estaba asignado antes del pago del diseño; si se asigna después, nunca lo ve. No le llegan avisos de propuesta, aceptación ni entrega. No aparece en la lista de responsables de etapas.

**Gerencia**
- Bien: los pagos a mano, el valor corregido (F) y "No aprobó" (E) llegan a Operflow al instante. El historial queda claro.
- Fallas: los botones de pagos a mano usan el aviso del navegador y tras confirmar no aparece ningún mensaje (hay que recargar). Al corregir el valor desde la web se reemplaza el "motivo del cambio" que había escrito Operflow en la propuesta. El valor con medidas "recalcular" proponía $6.000.000 aunque la propuesta aceptada era de $2.000 (hubo que elegir "A mano"). Visita y Cotización quedan pendientes en leads de la web y bloquean el acta.

**Supervisor / jefe de producción** (no existe el rol "jefe de taller"; lo hace el jefe de producción de cada ciudad)
- Ve el Panel, asigna etapas y ve pagos de su ciudad.
- Fallas: el Control de calidad dice que "se termina con el checklist todo en OK", pero no se cierra sola; hay que marcarla a mano. Los avisos al celular que vienen de la web dependen de que un jefe abra el inicio. Si calidad sale con fallas no se avisa al carpintero. El checklist sale arriba en la ficha aunque el proyecto siga en venta.

**Carpintero**
- Le llega aviso cuando le asignan una etapa y la ve en "Mis etapas".
- Fallas: si se la asignan antes del anticipo, al moverla le sale error y no se le explica que está esperando el pago. Tampoco le llega aviso cuando ya puede empezar.

**Instalador**
- Fallas: solo ve el acta si es responsable de Instalación. En el ejercicio nadie lo era y el acta igual se firmó desde gerencia. Ve "Falta pagar el saldo" sin el monto y no le avisan cuando se paga. Tras la firma, el proyecto desaparece de "Mis etapas".

**Otros:** Operflow acepta un .skp falso sin revisarlo. El texto "Necesita al menos una foto" sigue visible después de subirla.

## Las 5 mejoras que propongo (en orden)
1. Arreglar los avisos Operflow → web (secreto) y hacer que la web limpie espacios del secreto.
2. Que los leads de la web salten Visita y Cotización, o se den por hechas al pagar el diseño.
3. Avisar al responsable de la siguiente etapa cuando llega el anticipo o el saldo y mostrar "esperando pago" en "Mis etapas"; cerrar Control de calidad sola con el checklist en OK.
4. Asesor: unirlo al proyecto aunque se asigne después y avisarle de asignación, propuesta, aceptación y entrega.
5. Cliente: precio en "Pagar el diseño", propuesta bajo hechomadera.com, render sin nombre de archivo y siguiente paso tras aceptar.
6. Celular: el botón flotante de WhatsApp tapa "Siguiente" en el configurador.
