# FINANZA

Plataforma de finanzas personales construida con Next.js, TypeScript y Supabase.

## Inicio rápido

1. Copia `.env.example` a `.env.local` y agrega las credenciales de Supabase.
2. Ejecuta el script de `supabase/schema.sql` en el SQL Editor de tu proyecto Supabase.
3. Configura Google OAuth y la URL de redirección en Supabase Auth.
4. Instala dependencias: `npm install`.
5. Inicia: `npm run dev`.

Sin credenciales, la interfaz arranca con datos locales de demostración para evaluar los flujos. La capa de datos está diseñada para sustituirse por las consultas a Supabase antes de producción.

## Despliegue en Vercel

Vercel debe importar **esta carpeta**, la que contiene `package.json`, `app/` y `vercel.json`. No selecciones la subcarpeta `Finanzas App`: contiene únicamente un repositorio Git vacío y provocará una página `404 NOT_FOUND`.

En Vercel:

1. Ve a *Project Settings → General → Root Directory* y déjalo vacío (o selecciona la carpeta raíz de este proyecto).
2. Usa `npm run build` como comando de compilación y deja el directorio de salida sin configurar; Next.js lo gestiona automáticamente.
3. Haz un nuevo despliegue después de subir todos los archivos de esta carpeta al repositorio conectado.
