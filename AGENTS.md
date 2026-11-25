# Instrucciones del proyecto

FINANZA maneja información financiera sensible. Lee `docs/PRODUCT_SPEC.md`, `docs/DIAGNOSTICO.md` y `docs/FINANCIAL_RULES.md` antes de cambiar reglas de negocio. Preserva datos y cambios existentes; no ejecutes migraciones destructivas ni despliegues sin autorización. No presentes una interfaz como funcionalidad verificada. Usa datos sintéticos para pruebas y registra limitaciones en la documentación. El código actual es un prototipo local, no un sistema seguro para producción.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
