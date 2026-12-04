import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { invitations } from "../src/data/invitations.ts";

const dist = new URL("../dist/", import.meta.url);

test("cada invitacion genera una ruta independiente con nombre, cupos y noindex", async () => {
  const ids = invitations.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length, "Los IDs deben ser unicos");
  assert.deepEqual((await readdir(new URL("invitacion/", dist))).sort(), [...ids].sort());

  for (const { id, name, seats } of invitations) {
    assert.ok(Number.isInteger(seats) && seats > 0, `Cupos invalidos: ${id}`);
    const html = await readFile(new URL(`invitacion/${id}/index.html`, dist), "utf8");
    const guest = html.match(/<p\b[^>]*class="[^"]*\bfont-script\b[^"]*"[^>]*>([\s\S]*?)<\/p>/);
    assert.equal(guest?.[1].trim(), name, `Nombre incorrecto: ${id}`);
    assert.ok(html.includes(`${seats} ${seats === 1 ? "cupo" : "cupos"}</p>`), `Cupos incorrectos: ${id}`);
    assert.match(html, /<meta name="robots" content="noindex, nofollow"/);
    assert.match(html, /<meta name="referrer" content="no-referrer"/);
  }
});

test("la portada es generica y no publica cupos ni enlaces a invitados", async () => {
  const html = await readFile(new URL("index.html", dist), "utf8");
  assert.ok(html.includes("Te esperamos"));
  assert.ok(!html.includes("Cupos reservados para ti"));
  assert.ok(!html.includes("[N]"));
  assert.ok(!html.includes("/invitacion/"));
});

test("los nombres repetidos conservan invitaciones distintas", async () => {
  const groups = Map.groupBy(invitations, ({ name }) => name);
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (const { id } of group) {
      await readFile(new URL(`invitacion/${id}/index.html`, dist));
    }
    assert.equal(new Set(group.map(({ id }) => id)).size, group.length);
  }
});

test("RSVP no solicita nombres ni permite confirmar hasta conectar la API", async () => {
  const html = await readFile(new URL(`invitacion/${invitations[0].id}/index.html`, dist), "utf8");
  const section = html.match(/<section\b[^>]*>(?:(?!<\/section>)[\s\S])*?Confirma tu asistencia[\s\S]*?<\/section>/)?.[0];
  assert.ok(section, "Debe existir la seccion RSVP");
  assert.doesNotMatch(section, /<input\b|<label\b/);
  assert.match(section, /<button\b[^>]*\bdisabled\b[^>]*>\s*Haz clic aquí para confirmar tu asistencia\s*<\/button>/);
  assert.ok(section.includes("La confirmación en línea estará disponible próximamente."));
  assert.ok(section.includes("no va a asistir"));
  const contacts = [...section.matchAll(/href="(https:\/\/wa\.me\/\d+)"/g)].map((match) => match[1]);
  assert.equal(contacts.length, 2);
  for (const contact of contacts) {
    assert.match(contact, /^https:\/\/wa\.me\/57\d{10}$/);
  }
});
