# Invitación de boda

Proyecto estático con Astro y Tailwind. La portada `/` muestra una invitación
genérica, sin destinatario ni cupos. Cada entrada de `src/data/invitations.ts`
genera una página personalizada en `/invitacion/<id>/` mediante `getStaticPaths()`.
El diseño se comparte en `src/components/Invitation.astro`.

## Invitaciones personalizadas

- Edita `name` y `seats` en `src/data/invitations.ts` para cambiar el destinatario
  y sus cupos. Cada fila es una invitación independiente, incluso con nombres repetidos.
- Conserva los IDs existentes: cambiarlos rompe los enlaces ya enviados.
- Para agregar una invitación, genera otro ID con
  `node -e "console.log(require('node:crypto').randomBytes(8).toString('hex'))"`.
- Ejecuta `pnpm build` y vuelve a desplegar después de cambiar la lista.
- Para ver todos los enlaces en formato CSV, solo en la terminal:

  ```sh
  pnpm --silent invitations:links
  pnpm --silent invitations:links https://tu-dominio.com/
  ```

  Sin argumento usa `http://localhost:4321/`. No publiques el listado ni lo
  guardes dentro de `public/`.

Las páginas personalizadas incluyen `noindex, nofollow` y no envían su URL como
referente a sitios externos. Los IDs no contienen nombres, pero **no son
autenticación**: cualquiera con el enlace puede acceder y `noindex` es solo una
indicación para buscadores. La lista forma parte del código fuente; no publiques
el repositorio si no quieres exponerla. No se envía la lista completa al navegador.
La personalización no registra ni valida confirmaciones de asistencia.
El botón RSVP está deshabilitado y muestra un aviso hasta integrar la API de
Google Sheets. Los enlaces de WhatsApp permiten avisar a los novios si alguien
dentro de los cupos asignados no asistirá; no registran una confirmación.

## Validación

```sh
pnpm build
node --test
```

Las pruebas revisan el HTML pre-renderizado de las invitaciones: rutas
independientes, destinatarios, cupos (incluido el singular) y metadatos.
También verifican que la portada invoque la plantilla compartida sin datos de
ningún invitado.

## Desarrollo

- `pnpm astro dev --background`: inicia el servidor local.
- `pnpm astro dev status`: consulta su estado.
- `pnpm astro dev stop`: detiene el servidor.
- `pnpm preview`: sirve la compilación localmente.

Documentación de [rutas estáticas de Astro](https://docs.astro.build/en/guides/routing/).
