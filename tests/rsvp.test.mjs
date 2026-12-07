import assert from "node:assert/strict";
import test from "node:test";
import { createRsvpHandler } from "../src/lib/rsvp.ts";
import { invitations } from "../src/data/invitations.ts";
import { initRsvp } from "../src/scripts/rsvp.ts";

const POST = createRsvpHandler("test-script");

function request(body, origin = "https://invitation.test") {
  return {
    request: new Request("https://invitation.test/api/rsvp", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  };
}

test("RSVP envia los datos canonicos y verifica el ID de la respuesta", async (t) => {
  const invitation = invitations[0];
  const fetch = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://script.google.com/macros/s/test-script/exec");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), invitation);
    return Response.json({ result: "success", id: invitation.id });
  });
  const response = await POST(request({ id: invitation.id, name: "Otro", seats: 999 }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  assert.equal(fetch.mock.callCount(), 1);
});

test("RSVP rechaza origenes e IDs invalidos sin enviar datos", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => assert.fail("No debe enviar"));
  assert.equal((await POST(request({ id: invitations[0].id }, "https://other.test"))).status, 403);
  assert.equal((await POST(request({ id: "inexistente" }))).status, 400);
  t.mock.method(console, "error", () => { });
  assert.equal((await createRsvpHandler(undefined)(request({ id: invitations[0].id }))).status, 500);
  assert.equal(fetch.mock.callCount(), 0);
});

test("RSVP no considera exitosas respuestas HTTP o de aplicacion invalidas", async (t) => {
  t.mock.method(console, "error", () => { });
  const fetch = t.mock.method(globalThis, "fetch");
  for (const response of [
    new Response("Error", { status: 500 }),
    Response.json({ result: "Error", id: invitations[0].id }),
    Response.json({ result: "success", id: "otro" }),
    new Response("<html>Error</html>"),
  ]) {
    fetch.mock.mockImplementation(async () => response);
    assert.equal((await POST(request({ id: invitations[0].id }))).status, 502);
  }
  fetch.mock.mockImplementation(async () => { throw new Error("Network"); });
  assert.equal((await POST(request({ id: invitations[0].id }))).status, 502);
});

function browser(t) {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  for (const [key, value] of Object.entries({ localStorage: storage, window: new EventTarget() })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    });
  }
  const create = (id = invitations[0].id) => {
    let click;
    const button = {
      disabled: true,
      setAttribute() { },
      removeAttribute() { },
      addEventListener(_type, listener) { click = listener; },
    };
    const status = { textContent: "" };
    initRsvp({
      dataset: { invitationId: id },
      querySelector: (selector) => selector === "[data-rsvp-button]" ? button : status,
    });
    return { button, status, click: () => click?.() };
  };
  return { values, storage, create };
}

test("el boton bloquea dobles clics y persiste el exito por invitacion", async (t) => {
  const { values, create } = browser(t);
  let resolve;
  const fetch = t.mock.method(globalThis, "fetch", () => new Promise((done) => { resolve = done; }));
  const ui = create();
  assert.equal(ui.button.disabled, false);
  const sending = ui.click();
  await ui.click();
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(ui.button.disabled, true);
  resolve(Response.json({ success: true }));
  await sending;
  assert.equal(values.get(`rsvp:confirmed:${invitations[0].id}`), "true");
  assert.equal(ui.button.disabled, true);
  await ui.click();
  assert.equal(fetch.mock.callCount(), 1);
  const reloaded = create();
  assert.equal(reloaded.button.disabled, true);
  assert.equal(reloaded.status.textContent, "¡Gracias! Tu asistencia está confirmada.");
  assert.equal(create(invitations[1].id).button.disabled, false);
});

test("un error permite reintentar sin guardar la bandera", async (t) => {
  const { values, create } = browser(t);
  t.mock.method(console, "error", () => { });
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ error: "Error" }, { status: 502 }));
  const ui = create();
  await ui.click();
  assert.equal(values.size, 0);
  assert.equal(ui.button.disabled, false);
  assert.match(ui.status.textContent, /No pudimos/);
  fetch.mock.mockImplementation(async () => Response.json({ success: true }));
  await ui.click();
  assert.equal(ui.button.disabled, true);
});

test("almacenamiento bloqueado impide enviar y un fallo posterior no habilita duplicados", async (t) => {
  const { storage, create } = browser(t);
  t.mock.method(console, "error", () => { });
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ success: true }));
  const ui = create();
  storage.setItem = () => { throw new Error("Storage blocked"); };
  await ui.click();
  assert.equal(ui.button.disabled, true);
  assert.match(ui.status.textContent, /no pudimos guardarlo/);
  await ui.click();
  assert.equal(fetch.mock.callCount(), 1);
  const blocked = create(invitations[1].id);
  assert.equal(blocked.button.disabled, true);
  assert.match(blocked.status.textContent, /almacenamiento/);
});
