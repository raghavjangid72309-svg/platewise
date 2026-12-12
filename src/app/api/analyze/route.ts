import { ApiError } from "@google/genai";
import { analyzePlate, MissingKeyError, type MediaType } from "@/lib/analyze";
import type { AnalyzeResponse } from "@/lib/types";

const ALLOWED: MediaType[] = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 4 * 1024 * 1024;
const NO_KEY = "The AI service is not configured. Put GEMINI_API_KEY in .env.local, then restart the server.";

function fail(error: string, status: number) {
  return Response.json({ ok: false, error } satisfies AnalyzeResponse, { status });
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Send the photo as multipart form data in a field named 'image'.", 400);
  }
  const file = form.get("image");
  if (!(file instanceof File)) return fail("No photo was attached.", 400);
  if (!ALLOWED.includes(file.type as MediaType)) return fail("Use a JPEG, PNG or WebP photo.", 415);
  if (file.size > MAX_BYTES) return fail("Photo is larger than 4 MB.", 413);

  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");

  try {
    const result = await analyzePlate(base64, file.type as MediaType);
    return Response.json({ ok: true, ...result } satisfies AnalyzeResponse);
  } catch (err) {
    if (err instanceof MissingKeyError) return fail(NO_KEY, 503);
    if (err instanceof ApiError) {
      console.error("Gemini API error", err.status, err.message);
      if (err.status === 400 && /api key/i.test(err.message)) {
        return fail("The Gemini API key was rejected. Check GEMINI_API_KEY in .env.local.", 503);
      }
      if (err.status === 401 || err.status === 403) {
        return fail("The Gemini API key was rejected. Check GEMINI_API_KEY in .env.local.", 503);
      }
      if (err.status === 429) {
        return fail("Too many scans for the free tier right now. Wait a minute and try again.", 429);
      }
      return fail("The AI service had a problem. Try again.", 502);
    }
    console.error(err);
    return fail(err instanceof Error ? err.message : "Analysis failed.", 500);
  }
}
