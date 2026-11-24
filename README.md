# FINANZA

Prototipo de finanzas personales construido con Next.js y TypeScript. Actualmente los datos se guardan en el navegador; Supabase y la autenticación todavía no están conectados. No está preparado para datos financieros reales ni para producción.

## Inicio rápido

1. Instala dependencias: `npm ci`.
2. Inicia: `npm run dev`.
3. Ejecuta las pruebas financieras: `node --test tests/financial.test.mjs`.

La interfaz contiene datos de demostración. El esquema de Supabase es un borrador no validado: no lo ejecutes en producción. Consulta `docs/DIAGNOSTICO.md` antes de cualquier despliegue.

## Despliegue en Vercel

Vercel debe importar **esta carpeta**, la que contiene `package.json`, `app/` y `vercel.json`. No selecciones la subcarpeta `Finanzas App`: contiene únicamente un repositorio Git vacío y provocará una página `404 NOT_FOUND`.

En Vercel:

1. Ve a *Project Settings → General → Root Directory* y déjalo vacío (o selecciona la carpeta raíz de este proyecto).
2. Usa `npm run build` como comando de compilación y deja el directorio de salida sin configurar; Next.js lo gestiona automáticamente.
3. Haz un nuevo despliegue después de subir todos los archivos de esta carpeta al repositorio conectado.
