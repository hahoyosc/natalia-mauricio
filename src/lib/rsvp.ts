import type { APIRoute } from "astro";
import { invitations } from "../data/invitations.ts";

const json = (body: object, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export const createRsvpHandler = (scriptId: string | undefined): APIRoute => async ({ request }) => {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return json({ error: "Origen no permitido." }, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Solicitud JSON inválida." }, 400);
  }

  const id =
    typeof body === "object" && body !== null && "id" in body
      ? body.id
      : undefined;
  const invitation = invitations.find((invitation) => invitation.id === id);
  if (!invitation) {
    return json({ error: "Invitación no válida." }, 400);
  }

  if (!scriptId) {
    console.error("Error al confirmar asistencia: falta GOOGLE_SCRIPT_ID.");
    return json({ error: "La confirmación no está disponible. Comunícate por WhatsApp." }, 500);
  }

  try {
    const response = await fetch(`https://script.google.com/macros/s/${scriptId}/exec`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(invitation),
      signal: AbortSignal.timeout(20_000),
    });
    const text = await response.text();
    let result: unknown;
    try {
      result = JSON.parse(text);
    } catch {
      // Apps Script reports doPost failures as an HTML page.
      const message = text
        .replace(/<(style|script)[\s\S]*?<\/\1>/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 300);
      throw new Error(`Apps Script HTTP ${response.status} devolvió HTML: ${message}`);
    }
    if (!response.ok) {
      throw new Error(`Apps Script HTTP ${response.status}`);
    }
    if (
      typeof result !== "object" ||
      result === null ||
      !("result" in result) ||
      result.result !== "success" ||
      !("id" in result) ||
      result.id !== invitation.id
    ) {
      throw new Error("Respuesta de confirmación no válida.");
    }
    return json({ success: true });
  } catch (error) {
    console.error("Error al confirmar asistencia:", error);
    return json(
      { error: "No pudimos verificar tu confirmación. Intenta de nuevo o comunícate por WhatsApp." },
      502,
    );
  }
};
