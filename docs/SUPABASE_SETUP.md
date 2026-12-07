# Preparación de Supabase

Crear proyectos separados de desarrollo y producción, con autenticación de correo habilitada y URLs de sitio y redirección configuradas. Guardar la URL y clave publicable en `.env.local` usando los nombres de `.env.example`; nunca enviar credenciales por chat ni añadir claves de servicio al cliente o a Git. Configurar correo de confirmación y recuperación, y Google solo cuando OAuth esté autorizado y probado. El esquema existente es preliminar: no aplicarlo a producción. Aún faltan migraciones revisadas, protección de rutas, RLS verificadas y pruebas con dos usuarios. Las credenciales deben suministrarse en el entorno seguro, no en documentación.

## Opción local en Windows

1. Abrir Docker Desktop y esperar a que el motor Linux esté iniciado. Se detectó Docker, pero el motor no estaba disponible durante esta revisión.
2. Desde la raíz del repositorio instalar la CLI como dependencia de desarrollo con `npm install --save-dev supabase` y ejecutar `npx supabase init`. Revisar los archivos generados antes de versionarlos.
3. Ejecutar `npx supabase start`. La primera vez descargará imágenes. El comando muestra la URL y claves locales; no publicar ni copiar claves privadas en el chat. Studio suele estar en `http://localhost:54323`.
4. Crear `.env.local` copiando `.env.example` y completar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` con la URL y clave publicable/anon del entorno local. Nunca poner `service_role` o una clave secreta en una variable `NEXT_PUBLIC_`.
5. Configurar dos usuarios sintéticos A y B en Authentication con correos distintos; para confirmaciones locales usar el servicio de correo de prueba provisto por el entorno local. No usar datos reales.
6. No ejecutar `supabase/schema.sql` todavía: no es una migración revisada y las políticas no protegen referencias cruzadas. La migración versionada y sus pruebas de RLS aún deben construirse. Preparar el bucket privado y sus políticas solo tras diseñar y probar membresías y acceso.
7. La URL y clave configuran el cliente existente, pero no completan la integración: faltan sesiones SSR, rutas protegidas y consultas persistentes. No es posible verificar el flujo de extremo a extremo hasta implementarlos.

## Proyecto remoto de desarrollo y Vercel

En Supabase crear una organización/proyecto exclusivamente de desarrollo, seleccionar región y guardar la contraseña de base de datos en un gestor seguro. En la sección Connect/API copiar solo URL y clave publicable a `.env.local`. Configurar Auth URL Configuration con el origen local y futuras rutas de callback reales; configurar proveedor de correo y Google únicamente cuando existan las rutas y credenciales OAuth. Crear usuarios sintéticos en Authentication. Las migraciones y políticas siguen pendientes de revisión y no se deben aplicar al proyecto de producción.

En Vercel, configurar las mismas variables públicas en Project Settings → Environment Variables para el entorno correspondiente y desplegar solo después de validar el flujo de desarrollo. Usar otro proyecto Supabase para producción y mantener separadas las variables. Las claves secretas solo pertenecen al servidor y no son necesarias para el cliente actual.

## Cloud: finanza-dev

La opción elegida para esta fase es un proyecto Cloud independiente llamado `finanza-dev`, sin datos reales. En su panel, copiar URL y clave publicable o anon a `.env.local` y configurar también el identificador del proyecto:

```
NEXT_PUBLIC_SUPABASE_URL=https://<referencia>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<clave-publicable-o-anon>
SUPABASE_DEV_PROJECT_REF=<referencia>
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

El servidor exige que la URL coincida exactamente con la referencia configurada; esta coincidencia no demuestra por sí sola el nombre ni la titularidad del proyecto. El propietario debe verificar que se trata de `finanza-dev`. `.env.local` está ignorado por Git. No pegar contraseñas ni claves secretas en el chat.

La ruta `/auth` y el área `/private` son una base no verificada en un servicio real. El dashboard `/` aún es una demostración pública y guarda datos en el navegador. Faltan persistencia financiera, RLS, almacenamiento y migraciones aplicables. No activar usuarios reales ni usar la app como producto financiero. No aplicar `schema.sql` preliminar.

Actualización: se prepararon una ruta de callback de recuperación y un proxy de renovación de sesión para `/private`; aún no se ha verificado el correo ni el flujo completo. El propietario indicó que añadió `http://localhost:3000/auth/callback` a las URLs permitidas. `NEXT_PUBLIC_APP_URL` se restringe actualmente a localhost o 127.0.0.1. El código de la demostración principal continúa sin conexión a la base.
