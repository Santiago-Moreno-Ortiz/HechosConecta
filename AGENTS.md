# Trabajo en Hechos Conecta

Leer README.md y la documentación de docs/ antes de implementar funcionalidades. Respetar el alcance de la fase acordada. Validar la fase anterior y obtener la indicación de continuar antes de avanzar.

- Mantener TypeScript estricto y limitar las dependencias a las necesarias.
- Separar presentación, aplicación, negocio y acceso a datos. Justificar cualquier cambio a funcionalidades existentes.
- Implementar pruebas de cada regla de negocio relevante y mantener las interfaces accesibles.
- Verificar los permisos administrativos en el servidor y la titularidad de los recursos individuales.
- Nunca almacenar contraseñas de personas en texto plano ni utilizar una contraseña temporal compartida.
- Proteger secretos y utilizar únicamente datos ficticios en desarrollo.
- Actualizar la documentación con los cambios y registrar únicamente pruebas realmente ejecutadas.
- Solicitar autorización antes de eliminar datos o volúmenes Docker o de realizar commits o push.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
