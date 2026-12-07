import { createRsvpHandler } from "../../lib/rsvp.ts";

export const POST = createRsvpHandler(import.meta.env.GOOGLE_SCRIPT_ID);
