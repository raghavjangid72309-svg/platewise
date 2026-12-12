import Anthropic from "@anthropic-ai/sdk";
import { analyzePlate, type MediaType } from "@/lib/analyze";
import type { AnalyzeResponse } from "@/lib/types";

const ALLOWED: MediaType[] = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 4 * 1024 * 1024;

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
    if (err instanceof Anthropic.AuthenticationError) {
      return fail("The AI service is not configured. Run `ant auth login` or set ANTHROPIC_API_KEY, then restart the server.", 503);
    }
    if (err instanceof Anthropic.RateLimitError) {
      return fail("Too many scans at once. Wait a few seconds and try again.", 429);
    }
    if (err instanceof Anthropic.BadRequestError && /credit balance/i.test(err.message)) {
      return fail("The AI account is out of credit. Add credits in the Claude Console under Plans & Billing.", 402);
    }
    if (err instanceof Anthropic.APIError) {
      console.error("Claude API error", err.status, err.message);
      return fail("The AI service had a problem. Try again.", 502);
    }
    if (err instanceof Error && /credentials|api key|apiKey|authToken/i.test(err.message)) {
      return fail("The AI service is not configured. Run `ant auth login` or set ANTHROPIC_API_KEY, then restart the server.", 503);
    }
    console.error(err);
    return fail(err instanceof Error ? err.message : "Analysis failed.", 500);
  }
}
