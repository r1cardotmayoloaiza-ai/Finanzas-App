# Reglas financieras

Una transferencia entre cuentas propias no es ingreso ni gasto. Préstamos y recuperación de capital no son ingresos generados; pagar capital reduce deuda y los intereses son gasto. Las reservas de bolsillos no son gastos por sí mismas. Cuentas por cobrar y cupos de tarjeta no son dinero líquido; pagar tarjeta no debe duplicar compras. Los saldos deben ser reconciliables con operaciones atómicas, idempotentes y reversibles.

Actualmente solo se suman ingresos y gastos enteros para estadísticas y se excluyen tarjetas del saldo líquido mostrado. Existe una función de transferencia probada aisladamente, sin interfaz ni persistencia transaccional. El saldo almacenado todavía es mutable y no puede reconciliarse; no reclasificar históricos automáticamente. Antes de producción definir unidades mínimas por moneda y límites seguros, validación en servidor y migración conservadora.

Se añadieron funciones puras para separar capital, intereses y cargos y calcular disponible después de reservas y compromisos. Son contratos de cálculo en pesos enteros, no operaciones persistidas, atómicas o protegidas contra duplicados. No integrarlas con saldos reales hasta completar el libro transaccional y sus pruebas de integración.

En el SQL de prueba de desarrollo se rechazan operaciones confirmadas posteriores a la fecha actual en `America/Bogota`. Una reversión no puede preceder a su original. Para obligaciones y tarjetas se rechazan operaciones y reversiones con una fecha anterior a movimientos ya registrados de la misma obligación o tarjeta. Para eventos del mismo día, el orden es el de registro: la fecha no determina la hora efectiva. La programación futura y una cronología intradía verificable quedan pendientes.
