# Hito W10 · La web completa el contrato v0.4 con Operflow (2026-12-14)
> Diario del hito. Se agrega información; no se borra. Decisiones: `docs/DECISIONES.md` (2026-12-14).

## Por qué
El ESTADO de Operflow ("La web (O7, O6, O5, O3)") listaba pendientes de la web: eventos nuevos, `valor_aceptado`, 410, `aviso_id`, copiar el contrato, avisar si cambia la fórmula, fechas con zona, fotos de 7 días y consultar `/api/v1/ciudades`.

## Revisión (código contra contrato v0.4)
| Punto | Estado antes | Qué se hizo |
| --- | --- | --- |
| Eventos nuevos (`valor_aceptado`, `cancelado`, `no_aprobado`, `reactivado`) | Hechos en W8 | — |
| Evento desconocido | Respondía 400 | 200, se anota y correo a gerencia |
| `valor_aceptado` y saldo por calidad (v0.4) | Hechos (W8 y medidas antes) | — |
| 410 en A, C, E, F y G | Cancelaba sin reintentos y lo anotaba | + correo a gerencia |
| `aviso_id` | Hecho en W8 | — |
| Copia del contrato v0.4 | Idéntica a la de Operflow | — |
| Fórmula del precio | Sin aviso | Prueba fija + nota en `lib/precios/calcular.ts` |
| Fechas con zona | La base ya las daba con `+00:00` | Se fuerza `...Z` (`fechaConZona`) |
| Fotos ≥ 7 días | 8 días desde W8 | — |
| `/api/v1/ciudades` | No se consultaba (lista fija) | `lib/integracion/ciudades.ts`, configurador y aviso en `/admin/precios` |

## Pruebas
- `npm test`: 36 archivos, 457 pruebas en verde. Nuevas: `tests/ciudades-operflow.test.ts`, evento desconocido (`tests/api-pagos.test.ts`), 410 con correo y fechas (`tests/salida-operflow.test.ts`), fórmula compartida (`tests/precios.test.ts`).
- Lint, tipos y `npm run build` sin errores.
- Navegador (local, sin Operflow conectado): `/cocinas/configurar` muestra Barranquilla y Santa Marta, sin errores en consola. `/admin/precios` necesita sesión de gerencia: no se revisó en pantalla.

## Pendiente
- Alberto revisa y fusiona el PR. Después de publicar: abrir `/admin/precios` y ver que no salga el aviso de ciudades (Operflow tiene las dos).
