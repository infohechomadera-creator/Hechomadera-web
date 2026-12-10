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
- Web: 445 pruebas, tipos y compilación sin errores.
- Operflow: 54 pruebas nuevas sin fallas; las del orden viejo dan lo mismo que antes (1 falla anterior, en O4).
- Falta: ensayo con un cliente ficticio y probar en celular.

## Paso a producción (Alberto, el mismo día)
1. Copia de datos de los dos Supabase en `respaldos/`.
2. Web: SQL `20261210000100_medidas_antes.sql` y después la fusión a `main`.
3. Operflow: fusión a `main` y SQL `supabase/hito-O11-medidas-antes.sql`.
4. Ensayo con un cliente ficticio hasta la propuesta.

Revertir: `revert` de la fusión en GitHub y las notas al inicio de cada SQL.
