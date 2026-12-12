"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useScans } from "@/lib/store";
import { summarize, toCsv } from "@/lib/stats";

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const lakh = (n: number) => (n >= 100000 ? `₹${(n / 100000).toFixed(1)} L` : inr(n));
const kg = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)} t` : n >= 100 ? `${Math.round(n)} kg` : `${n.toFixed(1)} kg`);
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
      <section className="band bg-terra text-center min-h-[70vh] flex items-center">
        <div className="band-inner">
          <h1 className="font-display font-black text-5xl md:text-6xl leading-[1.02]">No plates scanned yet</h1>
          <p className="text-peach text-lg mt-5">
            Put a phone above the tray-return counter and photograph plates as students drop them off. The report
            fills in after the first scan.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/scan" className="pill">Scan the first plate</Link>
            <button onClick={loadSample} className="pill pill-light">Load sample data</button>
          </div>
        </div>
      </section>
    );
  }

  const share = s.servedGPerPlate ? Math.min(1, s.gPerPlate / s.servedGPerPlate) : 0;
  const maxTrend = Math.max(...s.trend.map((t) => t.gPerPlate), 1);
  const maxRate = Math.max(...s.dishStats.map((d) => d.wasteRate), 0.01);
  // Answer about the dish in the pattern headline, so the story stays on one dish.
  const top =
    s.dishStats.find((d) => d.name === s.insight?.dishName && d.cutKgPerMeal > 0) ??
    s.dishStats.find((d) => d.cutKgPerMeal > 0);

  return (
    <>
      {/* Hero: the plate ring */}
      <section className="band bg-terra text-center pb-20">
        <div className="band-inner">
          {isSample && (
            <p className="inline-block rounded-full bg-black/20 text-peach text-sm px-4 py-1.5 mb-6">
              Sample data: 14 days of made-up scans. <Link href="/scan" className="underline underline-offset-4 text-white">Scan a real plate</Link> to replace it.
            </p>
          )}
          <p className="text-xs font-semibold tracking-[0.12em] uppercase text-peach/80">
            Kitchen report · {s.plates.toLocaleString("en-IN")} plates scanned
          </p>
          <h1 className="font-display font-black text-[44px] md:text-7xl leading-[1.02] mt-3">
            Every plate comes back with food on it
          </h1>
          <p className="text-peach text-lg mt-5">
            On average, <strong className="text-white">{Math.round(share * 100)}%</strong> of what a student is served
            goes in the bin.
          </p>

          <div className="relative mx-auto mt-10 w-[min(78vw,330px)] aspect-square rounded-full shadow-[0_30px_60px_rgba(0,0,0,0.35)] bg-[radial-gradient(circle,#f7f4ee_0_54%,#e2dccf_55%_58%,#fbf8f2_59%_100%)]">
            <svg viewBox="0 0 100 100" className="absolute inset-0" aria-hidden="true">
              <circle
                className="ring-arc"
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="var(--coral)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={`${Math.max(2, share * 276.5)} 277`}
                transform="rotate(-90 50 50)"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-navy">
              <span className="text-sm text-[#8a8799]">{Math.round(s.servedGPerPlate)} g served</span>
              <span className="font-display font-black text-[64px] leading-none num">{Math.round(s.gPerPlate)} g</span>
              <span className="text-sm text-[#8a8799]">comes back</span>
            </div>
          </div>
        </div>
      </section>

      {/* The numbers */}
      <section className="band text-center">
        <div className="band-inner">
          <h2 className="font-display font-black text-4xl md:text-5xl leading-[1.05]">
            Add it up, <span className="text-soft">and the bin gets expensive.</span>
          </h2>
          <label className="mt-6 inline-flex items-center gap-3 rounded-full bg-navy pl-5 pr-2 py-2 text-sm text-soft">
            Students per meal
            <input
              type="number"
              min={1}
              value={platesPerMeal}
              onChange={(e) => setPlatesPerMeal(Math.max(1, Number(e.target.value) || 1))}
              className="w-24 rounded-full bg-ink px-3 py-1.5 text-white num text-center"
            />
          </label>
          <div className="grid grid-cols-2 gap-3 mt-8 text-left">
            <Stat value={kg(s.projectedKgPerDay)} label="food wasted per day" />
            <Stat value={lakh(s.projectedCostPerMonth)} label="in the bin per month" coral />
            <Stat value={kg(s.projectedCo2PerMonth)} label="CO₂ per month" />
            <Stat value={pct(s.cleanPlateShare)} label="clean plates" />
          </div>
        </div>
      </section>

      {/* Pattern */}
      {s.insight && (
        <section className="band bg-mustard text-center">
          <div className="band-inner">
            <p className="text-[13px] font-semibold tracking-[0.08em] uppercase text-white/70">Pattern found</p>
            <h2 className="font-display font-black text-4xl md:text-[56px] leading-[1.05] mt-3">
              <span className="text-gold">“</span>
              {s.insight.dishName} comes back {pct(s.insight.rate)} uneaten on {s.insight.weekday}s.
              <span className="text-gold">”</span>
            </h2>
            <p className="text-white/85 text-lg mt-5">
              Against {pct(s.insight.otherRate)} on other days. Cook a smaller batch, then watch this number next week.
            </p>
            {top && (
              <div className="mt-8 flex flex-col gap-3 max-w-md mx-auto">
                <p className="self-end rounded-[22px_22px_6px_22px] bg-white text-navy font-semibold px-5 py-3.5 shadow-lg">
                  What should we cook less of?
                </p>
                <p className="self-start text-left rounded-[22px_22px_22px_6px] bg-navy text-white font-semibold px-5 py-3.5 shadow-lg">
                  {top.name}: about {top.cutKgPerMeal.toFixed(1)} kg less per meal. Saves {inr(top.savePerMeal)} each time.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Cook less */}
      <section className="band bg-leaf">
        <div className="band-inner">
          <div className="text-center">
            <h2 className="font-display font-black text-4xl md:text-5xl leading-[1.05]">
              Cook less. Save <span className="text-gold num">{lakh(s.savingsPerMonth)}</span> a month.
            </h2>
            <p className="text-white/85 text-lg mt-4">
              Each cut is 80% of the measured waste, so there&apos;s still food for seconds.
            </p>
          </div>
          <ul className="mt-8 rounded-[28px] bg-ink/45 p-2">
            {s.dishStats.map((d) => (
              <li key={d.id} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 items-center rounded-[22px] px-4 py-3.5 hover:bg-white/5">
                <span className="font-display font-extrabold text-xl">{d.name}</span>
                <span className="text-right">
                  <span className="font-display font-extrabold text-xl num">−{d.cutKgPerMeal.toFixed(1)} kg</span>
                  <span className="block text-xs text-white/60">per meal · saves {inr(d.savePerMeal)}</span>
                </span>
                <div className="col-span-2 flex items-center gap-3">
                  <div className="h-2.5 flex-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="grow-x h-full rounded-full"
                      style={{ width: `${(d.wasteRate / maxRate) * 100}%`, background: d.wasteRate > 0.2 ? "var(--coral)" : "var(--gold)" }}
                    />
                  </div>
                  <span className="text-xs text-white/70 whitespace-nowrap text-right num">{pct(d.wasteRate)} comes back</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Trend */}
      <section className="band text-center">
        <div className="band-inner">
          <h2 className="font-display font-black text-4xl md:text-5xl leading-[1.05]">
            Waste per plate, <span className="text-soft">day by day.</span>
          </h2>
          <p className="text-soft text-lg mt-4">Grams left on the average plate. Lower is better.</p>
          <div className="mt-10 rounded-[28px] bg-navy p-5 pt-8 h-64 flex items-end gap-1 sm:gap-1.5">
            {s.trend.map((t) => (
              <div key={t.day} className="flex-1 min-w-0 flex flex-col items-center gap-1.5 h-full justify-end group">
                <span className="text-[10px] num text-soft opacity-0 group-hover:opacity-100">{Math.round(t.gPerPlate)}g</span>
                <div
                  className="grow-y w-full rounded-t-lg bg-coral/80 group-hover:bg-coral"
                  style={{ height: `${(t.gPerPlate / maxTrend) * 100}%` }}
                  title={`${t.day}: ${Math.round(t.gPerPlate)} g per plate, ${t.plates} plates`}
                />
                <span className="text-[10px] text-soft/70 num">{Number(t.day.slice(8, 10))}</span>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap justify-center gap-3 text-sm">
            <button onClick={exportCsv} className="pill pill-light">Export scans (CSV)</button>
            {!isSample && <button onClick={loadSample} className="pill">Load sample data</button>}
            <button
              onClick={() => confirm("Delete every scan stored in this browser? This cannot be undone.") && clearAll()}
              className="rounded-full px-5 py-3 font-semibold text-coral hover:bg-coral/10"
            >
              Delete all scans
            </button>
          </div>
        </div>
      </section>
    </>
  );
}

function Stat({ value, label, coral }: { value: string; label: string; coral?: boolean }) {
  return (
    <div className="rounded-[22px] bg-navy p-5">
      <p className={`font-display font-black text-3xl md:text-4xl leading-tight num ${coral ? "text-coral" : "text-white"}`}>{value}</p>
      <p className="text-sm text-soft mt-1">{label}</p>
    </div>
  );
}
