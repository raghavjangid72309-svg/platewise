import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { MENU } from "./menu";
import type { DishLeftover } from "./types";

const PlateSchema = z.object({
  plate_empty: z.boolean(),
  dishes: z.array(
    z.object({
      dish_id: z.string(),
      leftover_fraction: z.number(),
    }),
  ),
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

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

export type MediaType = "image/jpeg" | "image/png" | "image/webp";

export async function analyzePlate(base64: string, mediaType: MediaType) {
  const response = await getClient().beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 4000,
    // If a safety classifier declines, the API retries on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(PlateSchema) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
          { type: "text", text: "Analyse the leftovers on this returned plate." },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("The AI declined to analyse this image. Try another photo.");
  }
  const parsed = response.parsed_output;
  if (!parsed) throw new Error("The AI response could not be read. Try again.");

  const known = new Set(MENU.map((d) => d.id));
  const dishes: DishLeftover[] = parsed.dishes
    .map((d) => ({
      dishId: known.has(d.dish_id) ? d.dish_id : "other",
      leftoverFraction: Math.min(2, Math.max(0, d.leftover_fraction)),
    }))
    .filter((d) => d.leftoverFraction > 0.02);

  return { dishes, plateEmpty: parsed.plate_empty || dishes.length === 0, note: parsed.note };
}
