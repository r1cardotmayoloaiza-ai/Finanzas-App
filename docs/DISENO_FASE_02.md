# Sistema visual FINANZA — avance de fase 02

La identidad provisional se conserva en `lib/config.ts`. La vista privada utiliza los tokens `--fin-*` en `app/private/private.css`: superficies claras u oscuras, azul de acción, azul marino de navegación, colores de texto, borde y texto secundario. El tema puede ser claro, oscuro o seguir el dispositivo; el tamaño y la ocultación visual de importes se guardan como preferencias no sensibles en el navegador.

La navegación privada conecta inicio, movimientos, cuentas, operaciones y preferencias. En móvil incluye registro rápido con acceso a ingresos, gastos, transferencias y abonos. El calendario está identificado como pendiente. La pantalla pública conserva sus datos de demostración separados y un ajuste visual compatible con su implementación anterior.

El indicador muestra saldo líquido derivado de asientos de cuentas no asociadas a tarjetas. No representa todavía el dinero disponible después de reservas o compromisos. Los formularios mantienen las operaciones existentes de Supabase; categorías, contactos y comprobantes no se presentan como asociados al ingreso o gasto cuando el backend todavía no lo soporta.

El modo sencillo aumenta tamaños y objetivos táctiles, pero requiere completar simplificación de navegación, pruebas de contraste y accesibilidad. El tema y modo sencillo todavía no se aplican a todas las páginas. Véanse `BACKLOG.md` y `TESTING.md` para las limitaciones y las comprobaciones realizadas.

Para revisión local, desde la carpeta de la aplicación ejecutar `npm install` y `npm run dev -- --hostname 127.0.0.1 --port 3000`. Abrir `http://localhost:3000` para la demostración o `http://localhost:3000/auth` para el acceso de desarrollo. La configuración de Supabase debe apuntar al proyecto de desarrollo; usar exclusivamente datos sintéticos.
