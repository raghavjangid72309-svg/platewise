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
    <>
      <section className="band bg-terra text-center pb-12">
        <div className="band-inner">
          <h1 className="font-display font-black text-[44px] md:text-6xl leading-[1.02]">Scan returned plates</h1>
          <p className="text-peach text-lg mt-4">
            Set today&apos;s menu once, then photograph each plate at the tray counter.
          </p>

          <fieldset className="mt-8">
            <legend className="mx-auto text-xs font-semibold tracking-[0.12em] uppercase text-peach/80 mb-3">Meal</legend>
            <div className="inline-flex rounded-full bg-black/20 p-1">
              {MEALS.map((m) => (
                <button
                  key={m}
                  onClick={() => setMeal(m)}
                  aria-pressed={meal === m}
                  className={`rounded-full px-5 py-2 text-sm font-semibold capitalize transition-colors ${
                    meal === m ? "bg-white text-navy shadow" : "text-peach hover:text-white"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-6">
            <legend className="mx-auto text-xs font-semibold tracking-[0.12em] uppercase text-peach/80 mb-3">
              On the menu today
            </legend>
            <div className="flex flex-wrap justify-center gap-2">
              {MENU.map((d) => (
                <button
                  key={d.id}
                  onClick={() => toggleServed(d.id)}
                  aria-pressed={served.includes(d.id)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                    served.includes(d.id) ? "bg-navy text-white" : "bg-white/10 text-peach hover:bg-white/20"
                  }`}
                >
                  {served.includes(d.id) ? "✓ " : ""}
                  {d.name}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      <section className="band pt-10">
        <div className="band-inner max-w-xl">
          <div className="flex justify-center gap-3 text-sm mb-6">
            <span className="rounded-full bg-navy px-4 py-2 text-soft">
              Plates scanned today <strong className="text-white num ml-1">{realToday}</strong>
            </span>
            {savedCount > 0 && (
              <Link href="/" role="status" className="rounded-full bg-leaf px-4 py-2 font-semibold">
                Saved {savedCount} · see report →
              </Link>
            )}
          </div>

          <div className="rounded-[28px] bg-navy p-5 min-h-[26rem] flex flex-col">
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
                className="flex-1 rounded-[22px] border-2 border-dashed border-white/15 hover:border-coral hover:bg-white/5 flex flex-col items-center justify-center gap-3 text-center p-8 transition-colors"
              >
                <span className="grid place-items-center w-16 h-16 rounded-full bg-coral text-white text-2xl" aria-hidden="true">
                  📷
                </span>
                <span className="font-display font-black text-3xl">Photograph a plate</span>
                <span className="text-sm text-soft">Shoot from straight above, whole plate in frame</span>
              </button>
            )}

            {status !== "idle" && preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="The plate being analysed" className="rounded-[22px] max-h-72 object-cover w-full" />
            )}

            {status === "analysing" && (
              <p role="status" className="mt-5 text-soft text-center animate-pulse">
                Reading the plate… finding each dish and how much is left
              </p>
            )}

            {status === "error" && (
              <div role="alert" className="mt-5 space-y-4 text-center">
                <p className="text-coral font-semibold">{error}</p>
                <button onClick={reset} className="pill pill-light text-sm">Try another photo</button>
              </div>
            )}

            {status === "review" && (
              <div className="mt-5 flex-1 flex flex-col">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-display font-black text-2xl">{dishes.length ? "Left on this plate" : "Clean plate!"}</h2>
                  <span className="font-display font-black text-2xl text-coral num">{grams} g</span>
                </div>
                {note && <p className="text-sm text-soft mt-1">{note}</p>}

                <ul className="mt-4 space-y-4">
                  {dishes.map((d, i) => (
                    <li key={i} className="rounded-[18px] bg-ink/60 px-4 py-3">
                      <label className="text-sm flex justify-between font-semibold">
                        <span>{DISH_BY_ID[d.dishId]?.name ?? "Other food"}</span>
                        <span className="num text-soft font-normal">{Math.round(d.leftoverFraction * 100)}% of a serving</span>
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
                        className="w-full mt-2"
                      />
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-soft/80 mt-3">The AI&apos;s estimate. Drag a slider if it looks wrong.</p>

                <div className="mt-auto pt-6 flex gap-3">
                  <button onClick={save} className="pill pill-light flex-1 justify-center">Save and scan next</button>
                  <button onClick={reset} className="rounded-full px-5 py-3 font-semibold text-soft hover:bg-white/5">
                    Discard
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
