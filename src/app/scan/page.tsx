"use client";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { DISH_BY_ID, MEALS, MENU, type Meal } from "@/lib/menu";
import { useScans } from "@/lib/store";
import { wasteKg } from "@/lib/stats";
import type { AnalyzeResponse, DishLeftover } from "@/lib/types";

type Status = "idle" | "analysing" | "review" | "error";

const noop = () => () => {};

function defaultMeal(): Meal {
  const h = new Date().getHours();
  return h < 11 ? "breakfast" : h < 17 ? "lunch" : "dinner";
}

// Shrink the photo before upload: faster on mess Wi-Fi and well within the AI's image limits.
async function compress(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read photo"))), "image/jpeg", 0.85),
  );
}

export default function ScanPage() {
  const { scans, addScan } = useScans();
  // Default the meal from the clock in the browser; the server render assumes lunch.
  const clockMeal = useSyncExternalStore(noop, defaultMeal, () => "lunch" as Meal);
  const [pickedMeal, setMeal] = useState<Meal | null>(null);
  const meal = pickedMeal ?? clockMeal;
  const [served, setServed] = useState<string[]>(["rice", "roti", "dal", "sabzi", "curd"]);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [dishes, setDishes] = useState<DishLeftover[]>([]);
  const [note, setNote] = useState("");
  const [savedCount, setSavedCount] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const realToday = scans.filter(
    (s) => s.source === "camera" && s.takenAt.slice(0, 10) === new Date().toISOString().slice(0, 10),
  ).length;

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setError("");
    setStatus("analysing");
    try {
      const blob = await compress(file);
      setPreview(URL.createObjectURL(blob));
      const body = new FormData();
      body.append("image", blob, "plate.jpg");
      const res = await fetch("/api/analyze", { method: "POST", body });
      const data = (await res.json()) as AnalyzeResponse;
      if (!data.ok) throw new Error(data.error);
      setDishes(data.dishes);
      setNote(data.note);
      setStatus("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setStatus("error");
    }
  }

  function save() {
    addScan({
      id: crypto.randomUUID(),
      takenAt: new Date().toISOString(),
      meal,
      // A dish the AI found must have been served, even if it was not ticked.
      served: [...new Set([...served, ...dishes.map((d) => d.dishId).filter((id) => id !== "other")])],
      dishes,
      note,
      source: "camera",
    });
    setSavedCount((n) => n + 1);
    reset();
  }

  function reset() {
    setStatus("idle");
    setDishes([]);
    setNote("");
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    if (input.current) input.current.value = "";
  }

  const toggleServed = (id: string) =>
    setServed((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const grams = Math.round(
    wasteKg({ id: "", takenAt: "", meal, served, dishes, source: "camera" }) * 1000,
  );

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 grid md:grid-cols-[1fr_1.2fr] gap-6">
      <aside className="space-y-5">
        <div>
          <h1 className="font-display text-3xl">Scan returned plates</h1>
          <p className="text-muted text-sm mt-1">
            Set today&apos;s menu once, then photograph each plate at the tray counter.
          </p>
        </div>

        <fieldset>
          <legend className="text-sm font-medium mb-2">Meal</legend>
          <div className="flex gap-2">
            {MEALS.map((m) => (
              <button
                key={m}
                onClick={() => setMeal(m)}
                aria-pressed={meal === m}
                className={`rounded-full px-4 py-1.5 text-sm capitalize border ${
                  meal === m ? "bg-ink text-paper border-ink" : "border-line bg-paper hover:bg-cream"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium mb-2">On the menu today</legend>
          <div className="flex flex-wrap gap-2">
            {MENU.map((d) => (
              <button
                key={d.id}
                onClick={() => toggleServed(d.id)}
                aria-pressed={served.includes(d.id)}
                className={`rounded-full px-3 py-1 text-sm border ${
                  served.includes(d.id)
                    ? "bg-turmeric/20 border-turmeric text-ink"
                    : "border-line bg-paper text-muted hover:bg-cream"
                }`}
              >
                {d.name}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="rounded-2xl border border-line bg-paper p-4 text-sm flex justify-between">
          <span className="text-muted">Plates scanned today</span>
          <span className="num font-semibold">{realToday}</span>
        </div>
        {savedCount > 0 && (
          <p role="status" className="text-sm text-leaf">
            Saved {savedCount} plate{savedCount > 1 ? "s" : ""} this session.{" "}
            <Link href="/" className="underline underline-offset-4">See the kitchen report</Link>
          </p>
        )}
      </aside>

      <section className="rounded-2xl border border-line bg-paper p-5 min-h-[28rem] flex flex-col">
        <input
          ref={input}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => onPhoto(e.target.files?.[0])}
        />

        {status === "idle" && (
          <button
            onClick={() => input.current?.click()}
            className="flex-1 rounded-xl border-2 border-dashed border-line hover:border-turmeric hover:bg-cream/60 flex flex-col items-center justify-center gap-2 text-center p-8"
          >
            <span className="font-display text-2xl">Photograph a plate</span>
            <span className="text-sm text-muted">Shoot from straight above, whole plate in frame</span>
          </button>
        )}

        {status !== "idle" && preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="The plate being analysed" className="rounded-xl max-h-72 object-cover w-full" />
        )}

        {status === "analysing" && (
          <p role="status" className="mt-4 text-muted animate-pulse">
            Reading the plate… identifying dishes and how much is left
          </p>
        )}

        {status === "error" && (
          <div role="alert" className="mt-4 space-y-3">
            <p className="text-chili">{error}</p>
            <button onClick={reset} className="rounded-full border border-line px-4 py-2 text-sm hover:bg-cream">
              Try another photo
            </button>
          </div>
        )}

        {status === "review" && (
          <div className="mt-4 flex-1 flex flex-col">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-xl">{dishes.length ? "Left on this plate" : "Clean plate"}</h2>
              <span className="num text-chili font-semibold">{grams} g wasted</span>
            </div>
            {note && <p className="text-sm text-muted mt-1">{note}</p>}

            <ul className="mt-3 space-y-3">
              {dishes.map((d, i) => (
                <li key={i}>
                  <label className="text-sm flex justify-between">
                    <span>{DISH_BY_ID[d.dishId]?.name ?? "Other food"}</span>
                    <span className="num text-muted">{Math.round(d.leftoverFraction * 100)}% of a serving</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={Math.min(1, d.leftoverFraction)}
                    aria-label={`Amount of ${DISH_BY_ID[d.dishId]?.name ?? "other food"} left`}
                    onChange={(e) =>
                      setDishes((list) =>
                        list.map((x, j) => (j === i ? { ...x, leftoverFraction: Number(e.target.value) } : x)),
                      )
                    }
                    className="w-full accent-[var(--turmeric)]"
                  />
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted mt-3">The AI&apos;s estimate. Drag a slider if it looks wrong.</p>

            <div className="mt-auto pt-5 flex gap-3">
              <button onClick={save} className="rounded-full bg-ink text-paper px-5 py-2.5 hover:bg-ink/90">
                Save and scan next
              </button>
              <button onClick={reset} className="rounded-full px-4 py-2.5 text-muted hover:bg-cream">
                Discard
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
