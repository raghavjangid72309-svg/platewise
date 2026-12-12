import { CO2_PER_KG, DISH_BY_ID, MENU } from "./menu";
import type { PlateScan } from "./types";

const OTHER_PORTION_KG = 0.1;
const OTHER_COST_PER_KG = 100;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
// Keep a safety buffer: only cut 80% of the measured waste so nobody goes hungry.
const CUT_SHARE = 0.8;

export function wasteKg(scan: PlateScan) {
  return scan.dishes.reduce((sum, d) => {
    const portion = DISH_BY_ID[d.dishId]?.portionKg ?? OTHER_PORTION_KG;
    return sum + portion * d.leftoverFraction;
  }, 0);
}

export function wasteCost(scan: PlateScan) {
  return scan.dishes.reduce((sum, d) => {
    const dish = DISH_BY_ID[d.dishId];
    const kg = (dish?.portionKg ?? OTHER_PORTION_KG) * d.leftoverFraction;
    return sum + kg * (dish?.costPerKg ?? OTHER_COST_PER_KG);
  }, 0);
}

export type DishStat = {
  id: string;
  name: string;
  servedCount: number;
  wasteRate: number; // share of each served portion that came back
  wasteKg: number;
  cutKgPerMeal: number;
  savePerMeal: number; // ₹
};

export type Insight = { dishName: string; weekday: string; rate: number; otherRate: number };

export function summarize(scans: PlateScan[], platesPerMeal: number) {
  const plates = scans.length;
  const totalKg = scans.reduce((s, x) => s + wasteKg(x), 0);
  const totalCost = scans.reduce((s, x) => s + wasteCost(x), 0);
  const gPerPlate = plates ? (totalKg / plates) * 1000 : 0;
  const costPerPlate = plates ? totalCost / plates : 0;
  const emptyPlates = scans.filter((s) => s.dishes.length === 0).length;
  // Food served per plate (all dishes on the menu), to show waste as a share of the plate.
  const servedGPerPlate = plates
    ? (scans.reduce((sum, x) => sum + x.served.reduce((a, id) => a + (DISH_BY_ID[id]?.portionKg ?? 0), 0), 0) / plates) * 1000
    : 0;

  const meals = new Set(scans.map((s) => `${s.takenAt.slice(0, 10)}|${s.meal}`)).size;
  const mealsPerDay = meals && plates ? meals / Math.max(1, new Set(scans.map((s) => s.takenAt.slice(0, 10))).size) : 2;

  // Per-dish waste rate: leftover share across every plate where the dish was served.
  const dishStats: DishStat[] = MENU.map((dish) => {
    const servedScans = scans.filter((s) => s.served.includes(dish.id));
    const left = servedScans.reduce(
      (sum, s) => sum + (s.dishes.find((d) => d.dishId === dish.id)?.leftoverFraction ?? 0),
      0,
    );
    const wasteRate = servedScans.length ? left / servedScans.length : 0;
    // Kitchen cooks one serving per student; cut 80% of what comes back.
    const cutKgPerMeal = platesPerMeal * dish.portionKg * wasteRate * CUT_SHARE;
    return {
      id: dish.id,
      name: dish.name,
      servedCount: servedScans.length,
      wasteRate,
      wasteKg: left * dish.portionKg,
      cutKgPerMeal,
      savePerMeal: cutKgPerMeal * dish.costPerKg,
    };
  })
    .filter((d) => d.servedCount > 0)
    .sort((a, b) => b.wasteKg - a.wasteKg);

  // Strongest weekday pattern: the dish + weekday where waste is furthest above its usual rate.
  let insight: Insight | null = null;
  for (const dish of MENU) {
    for (let day = 0; day < 7; day++) {
      const on = scans.filter((s) => s.served.includes(dish.id) && new Date(s.takenAt).getDay() === day);
      const off = scans.filter((s) => s.served.includes(dish.id) && new Date(s.takenAt).getDay() !== day);
      if (on.length < 8 || off.length < 8) continue;
      const rate = (list: PlateScan[]) =>
        list.reduce((sum, s) => sum + (s.dishes.find((d) => d.dishId === dish.id)?.leftoverFraction ?? 0), 0) /
        list.length;
      const r = rate(on);
      const o = rate(off);
      if (r - o > 0.1 && (!insight || r - o > insight.rate - insight.otherRate)) {
        insight = { dishName: dish.name, weekday: WEEKDAYS[day], rate: r, otherRate: o };
      }
    }
  }

  // Daily trend, oldest first.
  const byDay = new Map<string, PlateScan[]>();
  for (const s of scans) {
    const key = s.takenAt.slice(0, 10);
    byDay.set(key, [...(byDay.get(key) ?? []), s]);
  }
  const trend = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([day, list]) => ({
      day,
      gPerPlate: (list.reduce((s, x) => s + wasteKg(x), 0) / list.length) * 1000,
      plates: list.length,
    }));

  const dailyPlates = platesPerMeal * mealsPerDay;
  const projectedKgPerDay = (gPerPlate / 1000) * dailyPlates;
  const projectedCostPerMonth = costPerPlate * dailyPlates * 30;

  return {
    plates,
    totalKg,
    gPerPlate,
    servedGPerPlate,
    cleanPlateShare: plates ? emptyPlates / plates : 0,
    projectedKgPerDay,
    projectedCostPerMonth,
    projectedCo2PerMonth: projectedKgPerDay * 30 * CO2_PER_KG,
    dishStats,
    insight,
    trend,
    // A dish only saves money on the meals where it is actually served.
    savingsPerMonth: plates
      ? dishStats.reduce((s, d) => s + d.savePerMeal * (d.servedCount / plates), 0) * mealsPerDay * 30
      : 0,
  };
}

export function toCsv(scans: PlateScan[]) {
  const rows = [["scan_id", "taken_at", "meal", "dish", "leftover_fraction", "waste_g", "source"]];
  for (const s of scans) {
    const list = s.dishes.length ? s.dishes : [{ dishId: "", leftoverFraction: 0 }];
    for (const d of list) {
      const portion = DISH_BY_ID[d.dishId]?.portionKg ?? (d.dishId ? OTHER_PORTION_KG : 0);
      rows.push([
        s.id,
        s.takenAt,
        s.meal,
        d.dishId || "(clean plate)",
        d.leftoverFraction.toFixed(2),
        (portion * d.leftoverFraction * 1000).toFixed(0),
        s.source,
      ]);
    }
  }
  return rows.map((r) => r.join(",")).join("\n");
}
