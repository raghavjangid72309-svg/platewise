import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { MENU } from "./menu";
import type { DishLeftover } from "./types";

// Gemini Flash is on Google AI Studio's free tier. Override with GEMINI_MODEL.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

// JSON schema Gemini must follow, and the matching Zod check on what comes back.
const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    plate_empty: { type: "boolean" },
    dishes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          dish_id: { type: "string", enum: [...MENU.map((d) => d.id), "other"] },
          leftover_fraction: { type: "number" },
        },
        required: ["dish_id", "leftover_fraction"],
      },
    },
    note: { type: "string" },
  },
  required: ["plate_empty", "dishes", "note"],
};

const PlateSchema = z.object({
  plate_empty: z.boolean(),
  dishes: z.array(z.object({ dish_id: z.string(), leftover_fraction: z.number() })),
  note: z.string(),
});

const SYSTEM = `You analyse photos of returned plates (thalis) in an Indian college mess to measure food waste.

Menu (dish_id: name, standard serving):
${MENU.map((d) => `- ${d.id}: ${d.name}, ${Math.round(d.portionKg * 1000)} g`).join("\n")}

For every food item still visible on the plate, return:
- dish_id: the matching menu id; use "other" only if nothing on the menu matches.
- leftover_fraction: how much of ONE standard serving is left, from 0 to 1 (0.25 = a quarter serving left, 1 = a full untouched serving). Use values above 1 only if clearly more than one serving was wasted.

Ignore dishes that were fully eaten (do not list them). Ignore sauce smears, peels and bones.
Set plate_empty to true if no meaningful food is left.
note: one short sentence describing what was left, for the kitchen staff.
If the image is not a plate of food, set plate_empty to true, return no dishes, and say so in note.`;

export class MissingKeyError extends Error {}

let client: GoogleGenAI | null = null;
function getClient() {
  if (!process.env.GEMINI_API_KEY) throw new MissingKeyError("GEMINI_API_KEY is not set");
  client ??= new GoogleGenAI({});
  return client;
}

export type MediaType = "image/jpeg" | "image/png" | "image/webp";

export async function analyzePlate(base64: string, mediaType: MediaType) {
  const interaction = await getClient().interactions.create({
    model: MODEL,
    system_instruction: SYSTEM,
    input: [
      { type: "image", data: base64, mime_type: mediaType },
      { type: "text", text: "Analyse the leftovers on this returned plate." },
    ],
    generation_config: { thinking_level: "low" },
    response_format: { type: "text", mime_type: "application/json", schema: RESPONSE_SCHEMA },
  });

  let parsed: z.infer<typeof PlateSchema>;
  try {
    parsed = PlateSchema.parse(JSON.parse(interaction.output_text ?? ""));
  } catch {
    throw new Error("The AI response could not be read. Try again.");
  }

  const known = new Set(MENU.map((d) => d.id));
  const dishes: DishLeftover[] = parsed.dishes
    .map((d) => ({
      dishId: known.has(d.dish_id) ? d.dish_id : "other",
      leftoverFraction: Math.min(2, Math.max(0, d.leftover_fraction)),
    }))
    .filter((d) => d.leftoverFraction > 0.02);

  return { dishes, plateEmpty: parsed.plate_empty || dishes.length === 0, note: parsed.note };
}
