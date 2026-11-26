# Fase 04: cálculo y simulación

La rama parte del commit `e59e20b` de `fase-03-perfiles-personalizacion`, que conserva el estado anterior como punto de restauración. Las fases anteriores siguen abiertas y no se deben usar datos reales.

## Reglas implementadas en el motor

- Disponible = saldo de cuentas líquidas − reservas activas − (compromisos pendientes hasta la fecha de corte − cobertura asignada a esos compromisos). Incluye obligaciones vencidas sin pagar y excluye las completamente pagadas. Permite déficit. Las asignaciones no pueden exceder la reserva ni el saldo pendiente y se rechazan referencias inexistentes o repetidas.
- El motor recibe los saldos ya calculados por su origen; no lee ni modifica el libro. Los saldos de tarjeta no se incluyen. Debe suministrarse únicamente dinero reservado que ya forme parte del saldo líquido.
- La proyección suma ingresos esperados solo al saldo proyectado y no registra operaciones. La ordenación intradía sigue el orden de entrada y no representa horas efectivas; no es una predicción garantizada.
- Ventas: cobradas y a crédito cuentan para la meta comercial; devoluciones restan y anulaciones no cuentan. El conteo de días usa días de semana elegidos y excluye feriados proporcionados; incluye el día actual si es hábil. Una meta cero no produce porcentaje y una meta pendiente sin días hábiles no produce promedio diario. El motor no registra ni contabiliza ventas en caja.

## Estado

La vista interactiva es una **simulación local**; sus compromisos se introducen manualmente, se asumen dentro del horizonte y no se guardan. No existe aún un modelo privado verificado para reservas, vencimientos, ingresos esperados ni ventas, por lo que no se presenta el cálculo como disponible real de un usuario. El motor de ventas todavía no está conectado a un registro comercial persistente. No se ha aplicado ninguna migración.

Pendiente: diseñar y validar migraciones incrementales con aislamiento por usuario y espacio; fuentes esperadas y su confirmación idempotente; pago y reversión de compromisos; catálogo y registro de ventas, crédito y devoluciones; calendario, días comerciales configurables y metas; conciliación con libro; persistencia e integración y pruebas reales entre usuarios y sesiones. La migración 007 de perfiles continúa pendiente de confirmar. No usar información financiera real.

Validación local: `node --test tests/planning.test.mjs` cubre reservas, cobertura, déficit, vencidos, pagos, ingresos esperados, metas, ventas a crédito/devoluciones y ausencia de días hábiles. `tests/phase04-browser.mjs` verifica el detalle interactivo, la proyección y el ancho móvil con datos sintéticos. Estas pruebas no sustituyen validaciones de Supabase o integridad transaccional de los módulos pendientes.
