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
El botón RSVP de cada invitación envía su ID a `/api/rsvp`. Esta ruta del servidor
obtiene el nombre y los cupos de la lista y envía `{ id, name, seats }` por POST
JSON al Apps Script. Solo acepta como éxito `{ "result": "success", "id": "<id enviado>" }`.
El ID de la implementación web del Apps Script (la parte entre `/s/` y `/exec`)
se define en `.env` como `GOOGLE_SCRIPT_ID=<id>`; este archivo no se versiona.
Vite lee `.env` solo al arrancar: reinicia el servidor de desarrollo tras cambiarlo.
El valor queda incluido en el código del servidor al compilar, así que en Cloudflare
debe definirse como variable del build. Si falta, la ruta responde error sin llamar a Google.
El despliegue necesita ejecutar el adaptador de Cloudflare; no basta con servir archivos estáticos.
No se envían confirmaciones desde la portada genérica.

Durante el envío el botón queda bloqueado. Tras el éxito, se guarda
`rsvp:confirmed:<id>` con valor `"true"` en localStorage y se mantiene deshabilitado,
también al recargar. Si el almacenamiento no está disponible, se indica usar WhatsApp.
La bandera es por invitación y navegador: borrarla, usar otro dispositivo o enviar
simultáneamente desde varias pestañas puede repetir la solicitud. El Apps Script debe
deduplicar por ID para garantizar una sola confirmación, incluso si guarda los datos
pero se pierde la respuesta. Los errores permiten reintentar y no guardan la bandera.
Los enlaces de WhatsApp permiten avisar a los novios si alguien
dentro de los cupos asignados no asistirá; no registran una confirmación.

## Validación

```sh
pnpm build
node --test
```

Las pruebas revisan el HTML pre-renderizado de las invitaciones: rutas
independientes, destinatarios, cupos (incluido el singular) y metadatos.
También verifican que la portada invoque la plantilla compartida sin datos de
ningún invitado. Las pruebas de RSVP simulan el Apps Script y el almacenamiento
del navegador: no envían confirmaciones reales.

## Desarrollo

- `pnpm astro dev --background`: inicia el servidor local.
- `pnpm astro dev status`: consulta su estado.
- `pnpm astro dev stop`: detiene el servidor.
- `pnpm preview`: sirve la compilación localmente.

Documentación de [rutas estáticas de Astro](https://docs.astro.build/en/guides/routing/).
