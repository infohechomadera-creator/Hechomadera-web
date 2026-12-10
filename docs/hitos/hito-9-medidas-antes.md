# Medidas antes de diseñar (2026-12-10)

Decisión y tabla: `docs/DECISIONES.md` (2026-12-10). Contrato v0.4.

## Qué cambió en la web (rama `medidas-antes-de-diseno`)
- **Saldo:** `leads.saldo_habilitado_at`. Lo prende el aviso B de calidad terminada, el valor con medidas aceptado (orden viejo) o gerencia con el botón "Habilitar el saldo". Migración `20261210000100_medidas_antes.sql`.
- **Dirección:** se pide en el enlace de pago antes del diseño y se edita en la ficha del lead (`lib/direccion.ts`).
- **Panel:** tras el anticipo, "Corregir el valor final (excepción)" en vez de "valor con medidas".
- **Textos:** portada, proyectos, cocinas, configurador, preguntas frecuentes, términos, privacidad, correos y asistente.

## Qué cambió en Operflow (rama `o11-medidas-antes`)
Ver `docs/hitos/hito-O11.md` de Operflow.

## Pruebas
- Web: 446 pruebas, tipos y compilación sin errores.
- Operflow: 54 pruebas nuevas sin fallas; las del orden viejo dan lo mismo que antes (1 falla anterior, en O4).
- Revisión independiente (validador): 4 fallas encontradas y corregidas (saldo bloqueado al poner el valor a mano, aviso de calidad demorado, diseño hecho antes de medir, calidad sin anticipo).
- Ensayo en producción el 2026-12-10, sin fallas, hasta el saldo. Falta: celular real.

## Paso a producción (hecho el 2026-12-10)
1. Copia de datos de los dos Supabase en `respaldos/`.
2. Web: **primero** el SQL `20261210000100_medidas_antes.sql` (funciona con la app vieja) y después la fusión a `main`. Al revés, los enlaces de pago y las fichas fallarían.
3. Operflow: fusión a `main` y enseguida el SQL `supabase/hito-O11-medidas-antes.sql`.
4. Ensayo con un cliente ficticio hasta el saldo. Revisar que no quede ningún cobro de diseño abierto sin dirección.

Revertir: `revert` de la fusión en GitHub y las notas al inicio de cada SQL.
