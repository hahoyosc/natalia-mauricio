const CONFIRMED_MESSAGE = "¡Gracias! Tu asistencia está confirmada.";

export function initRsvp(section: HTMLElement) {
  const id = section.dataset.invitationId;
  const button = section.querySelector<HTMLButtonElement>("[data-rsvp-button]");
  const status = section.querySelector<HTMLElement>("[data-rsvp-status]");
  if (!id || !button || !status) return;

  const key = `rsvp:confirmed:${id}`;
  try {
    if (localStorage.getItem(key) === "true") {
      status.textContent = CONFIRMED_MESSAGE;
      return;
    }
    // Verify storage is writable before allowing a confirmation.
    const probe = `${key}:probe`;
    localStorage.setItem(probe, "true");
    localStorage.removeItem(probe);
  } catch (error) {
    console.error("No se pudo acceder al almacenamiento de RSVP:", error);
    status.textContent = "Habilita el almacenamiento del navegador o confirma por WhatsApp.";
    return;
  }

  button.disabled = false;
  status.textContent = "";
  let sending = false;
  let confirmed = false;

  button.addEventListener("click", async () => {
    if (sending || confirmed) return;
    try {
      if (localStorage.getItem(key) === "true") {
        confirmed = true;
        button.disabled = true;
        status.textContent = CONFIRMED_MESSAGE;
        return;
      }
    } catch (error) {
      console.error("No se pudo leer la confirmación local:", error);
      button.disabled = true;
      status.textContent = "Habilita el almacenamiento del navegador o confirma por WhatsApp.";
      return;
    }

    sending = true;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    status.textContent = "Enviando confirmación…";
    try {
      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
        signal: AbortSignal.timeout(30_000),
      });
      const result: unknown = await response.json();
      if (
        !response.ok ||
        typeof result !== "object" ||
        result === null ||
        !("success" in result) ||
        result.success !== true
      ) {
        throw new Error("No se pudo verificar la confirmación.");
      }
      confirmed = true;
      status.textContent = CONFIRMED_MESSAGE;
      try {
        localStorage.setItem(key, "true");
      } catch (error) {
        console.error("No se pudo guardar la confirmación local:", error);
        status.textContent =
          "Tu asistencia está confirmada, pero no pudimos guardarlo en este navegador. No vuelvas a enviarla; comunícate por WhatsApp si tienes dudas.";
      }
    } catch (error) {
      console.error("Error al enviar RSVP:", error);
      status.textContent =
        "No pudimos verificar tu confirmación. Intenta de nuevo o comunícate por WhatsApp.";
    } finally {
      sending = false;
      button.disabled = confirmed;
      button.removeAttribute("aria-busy");
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key === key && event.newValue === "true") {
      confirmed = true;
      button.disabled = true;
      status.textContent = CONFIRMED_MESSAGE;
    }
  });
}
