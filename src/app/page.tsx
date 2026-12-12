"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useScans } from "@/lib/store";
import { summarize, toCsv } from "@/lib/stats";

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const kg = (n: number) => (n >= 100 ? Math.round(n).toLocaleString("en-IN") : n.toFixed(1)) + " kg";
const pct = (n: number) => Math.round(n * 100) + "%";

export default function Dashboard() {
  const { scans, isSample, clearAll, loadSample } = useScans();
  const [platesPerMeal, setPlatesPerMeal] = useState(600);
  const s = useMemo(() => summarize(scans, platesPerMeal), [scans, platesPerMeal]);

  function exportCsv() {
    const blob = new Blob([toCsv(scans)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `platewise-scans-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (scans.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="font-display text-3xl">No plates scanned yet</h1>
        <p className="mt-3 text-muted">
          Put a phone above the tray-return counter and photograph plates as students drop them off. The report fills in
          after the first scan.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/scan" className="rounded-full bg-ink text-paper px-5 py-2.5">Scan the first plate</Link>
          <button onClick={loadSample} className="rounded-full border border-line px-5 py-2.5 hover:bg-paper">
            Load sample data
          </button>
        </div>
      </div>
    );
  }

  const maxTrend = Math.max(...s.trend.map((t) => t.gPerPlate), 1);
  const maxRate = Math.max(...s.dishStats.map((d) => d.wasteRate), 0.01);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 space-y-6">
      {isSample && (
        <div className="rounded-xl border border-turmeric/40 bg-turmeric/10 px-4 py-3 text-sm flex flex-wrap items-center gap-3">
          <span>
            <strong>Sample data.</strong> This report shows 14 days of made-up scans so you can see how it works. Your
            first real scan replaces it.
          </span>
          <Link href="/scan" className="ml-auto underline underline-offset-4">Scan a real plate</Link>
        </div>
      )}

      <section className="flex flex-wrap items-end gap-4">
        <div>
          <p className="text-sm text-muted">Kitchen report · {s.plates.toLocaleString("en-IN")} plates scanned</p>
          <h1 className="font-display text-4xl md:text-5xl tracking-tight mt-1">
            Every plate comes back with <span className="text-chili num">{Math.round(s.gPerPlate)} g</span> of food.
          </h1>
        </div>
        <label className="ml-auto text-sm text-muted flex items-center gap-2">
          Students per meal
          <input
            type="number"
            min={1}
            value={platesPerMeal}
            onChange={(e) => setPlatesPerMeal(Math.max(1, Number(e.target.value) || 1))}
            className="w-24 rounded-lg border border-line bg-paper px-2 py-1 text-ink num"
          />
        </label>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Food wasted per day" value={kg(s.projectedKgPerDay)} sub={`at ${platesPerMeal} students per meal`} />
        <Stat label="Money in the bin per month" value={inr(s.projectedCostPerMonth)} sub="ingredient + fuel cost" tone="chili" />
        <Stat label="CO₂ per month" value={kg(s.projectedCo2PerMonth)} sub="2.5 kg CO₂e per kg food" />
        <Stat label="Clean plates" value={pct(s.cleanPlateShare)} sub="nothing left behind" tone="leaf" />
      </section>

      {s.insight && (
        <section className="rounded-2xl bg-ink text-paper p-6 md:p-8">
          <p className="text-xs uppercase tracking-widest text-turmeric">Pattern found</p>
          <p className="font-display text-2xl md:text-3xl mt-2 leading-snug">
            {s.insight.dishName} comes back <span className="text-turmeric">{pct(s.insight.rate)} uneaten</span> on{" "}
            {s.insight.weekday}s, against {pct(s.insight.otherRate)} on other days.
          </p>
          <p className="text-paper/70 mt-2 text-sm">
            Try a smaller batch or a different dish on {s.insight.weekday}s, then watch this number next week.
          </p>
        </section>
      )}

      <div className="grid md:grid-cols-5 gap-6">
        <section className="md:col-span-3 rounded-2xl border border-line bg-paper p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl">Cook less next week</h2>
            <p className="text-sm text-muted">
              Saves about <strong className="text-leaf num">{inr(s.savingsPerMonth)}</strong> a month
            </p>
          </div>
          <p className="text-sm text-muted mt-1">
            Each cut is 80% of the measured waste, so a buffer stays for students who want seconds.
          </p>
          <table className="w-full mt-4 text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="font-normal py-2">Dish</th>
                <th className="font-normal">Comes back</th>
                <th className="font-normal text-right">Cook less</th>
                <th className="font-normal text-right">Saves</th>
              </tr>
            </thead>
            <tbody>
              {s.dishStats.map((d) => (
                <tr key={d.id} className="border-t border-line">
                  <td className="py-2.5 pr-2">{d.name}</td>
                  <td className="w-[40%] pr-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 rounded-full bg-cream overflow-hidden">
                        <div
                          className="grow-x h-full rounded-full"
                          style={{
                            width: `${(d.wasteRate / maxRate) * 100}%`,
                            background: d.wasteRate > 0.2 ? "var(--chili)" : "var(--turmeric)",
                          }}
                        />
                      </div>
                      <span className="num w-10 text-right">{pct(d.wasteRate)}</span>
                    </div>
                  </td>
                  <td className="text-right num">{d.cutKgPerMeal.toFixed(1)} kg/meal</td>
                  <td className="text-right num text-leaf">{inr(d.savePerMeal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="md:col-span-2 rounded-2xl border border-line bg-paper p-5 flex flex-col">
          <h2 className="font-display text-xl">Waste per plate, by day</h2>
          <p className="text-sm text-muted mt-1">Grams left on the average plate. Lower is better.</p>
          <div className="mt-6 flex-1 min-h-48 flex items-end gap-1.5">
            {s.trend.map((t) => (
              <div key={t.day} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group">
                <span className="text-[10px] num text-muted opacity-0 group-hover:opacity-100">
                  {Math.round(t.gPerPlate)}g
                </span>
                <div
                  className="grow-y w-full rounded-t-md bg-turmeric/80 group-hover:bg-chili"
                  style={{ height: `${(t.gPerPlate / maxTrend) * 100}%` }}
                  title={`${t.day}: ${Math.round(t.gPerPlate)} g per plate, ${t.plates} plates`}
                />
                <span className="text-[10px] text-muted">
                  {new Date(t.day).toLocaleDateString("en-IN", { day: "numeric", month: "short" }).split(" ")[0]}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="flex flex-wrap gap-3 text-sm">
        <button onClick={exportCsv} className="rounded-full border border-line bg-paper px-4 py-2 hover:bg-cream">
          Export scans (CSV)
        </button>
        {!isSample && (
          <button onClick={loadSample} className="rounded-full border border-line px-4 py-2 hover:bg-paper">
            Load sample data
          </button>
        )}
        <button
          onClick={() => confirm("Delete every scan stored in this browser? This cannot be undone.") && clearAll()}
          className="rounded-full px-4 py-2 text-chili hover:bg-chili/10"
        >
          Delete all scans
        </button>
      </section>
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "chili" | "leaf" }) {
  const color = tone === "chili" ? "text-chili" : tone === "leaf" ? "text-leaf" : "text-ink";
  return (
    <div className="rounded-2xl border border-line bg-paper p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className={`font-display text-3xl mt-1 num ${color}`}>{value}</p>
      <p className="text-xs text-muted mt-1">{sub}</p>
    </div>
  );
}
