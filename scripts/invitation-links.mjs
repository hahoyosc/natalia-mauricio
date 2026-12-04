import { invitations } from "../src/data/invitations.ts";

const base = new URL(process.argv[2] ?? "http://localhost:4321/");
if (!["http:", "https:"].includes(base.protocol) || base.search || base.hash) {
  throw new Error("Indica una URL http(s) sin query ni fragmento.");
}
if (!base.pathname.endsWith("/")) base.pathname += "/";

const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
console.log("nombre,cupos,enlace");
for (const invitation of invitations) {
  const link = new URL(`invitacion/${invitation.id}/`, base).href;
  console.log([invitation.name, invitation.seats, link].map(quote).join(","));
}
