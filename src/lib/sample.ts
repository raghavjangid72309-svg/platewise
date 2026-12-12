import type { Meal } from "./menu";
import type { PlateScan } from "./types";

// Sample data so the dashboard is not empty on first open. It is clearly
// labelled in the UI and is replaced as soon as real plates are scanned.

// Weekly menu: weekday (0 = Sun) -> meal -> dish ids
const WEEK_MENU: Record<number, Partial<Record<Meal, string[]>>> = {
  0: { lunch: ["rice", "roti", "paneer", "dal", "salad", "kheer"], dinner: ["roti", "aloo", "dal", "rice"] },
  1: { lunch: ["rice", "roti", "dal", "sabzi", "curd"], dinner: ["roti", "rice", "aloo", "dal"] },
  2: { lunch: ["rice", "roti", "rajma", "salad", "curd"], dinner: ["roti", "rice", "sabzi", "dal"] },
  3: { lunch: ["rice", "roti", "dal", "aloo", "curd"], dinner: ["roti", "rice", "paneer", "dal"] },
  4: { lunch: ["rice", "roti", "rajma", "sabzi", "salad"], dinner: ["roti", "rice", "aloo", "dal", "kheer"] },
  5: { lunch: ["rice", "roti", "dal", "sabzi", "curd"], dinner: ["roti", "rice", "rajma", "dal"] },
  6: { lunch: ["rice", "roti", "paneer", "dal", "salad"], dinner: ["roti", "rice", "sabzi", "dal"] },
};

// Typical share of a serving that comes back, per dish.
const BASE_RATE: Record<string, number> = {
  rice: 0.2, roti: 0.12, dal: 0.22, rajma: 0.18, paneer: 0.06,
  sabzi: 0.3, aloo: 0.15, curd: 0.1, salad: 0.35, kheer: 0.04,
};

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export function makeSampleScans(days = 14, platesPerMeal = 24): PlateScan[] {
  const rand = rng(42);
  const scans: PlateScan[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let back = days; back >= 1; back--) {
    const date = new Date(today);
    date.setDate(today.getDate() - back);
    const weekday = date.getDay();
    for (const meal of ["lunch", "dinner"] as Meal[]) {
      const served = WEEK_MENU[weekday][meal] ?? [];
      for (let i = 0; i < platesPerMeal; i++) {
        const takenAt = new Date(date);
        takenAt.setHours(meal === "lunch" ? 13 : 20, Math.floor(rand() * 50), Math.floor(rand() * 60));
        const dishes = served.flatMap((dishId) => {
          let rate = BASE_RATE[dishId];
          // Patterns the dashboard should discover on its own:
          if (dishId === "rajma" && weekday === 2) rate = 0.48; // Tuesday rajma is unpopular
          if (dishId === "dal" && meal === "dinner") rate += 0.08; // dinner dal is over-cooked
          const pLeft = Math.min(0.9, rate * 1.6); // chance this student left some
          if (rand() > pLeft) return []; // finished it
          const left = Math.min(1, (rate / pLeft) * (0.6 + rand() * 0.8));
          return [{ dishId, leftoverFraction: Math.round(left * 20) / 20 }];
        });
        scans.push({
          id: `sample-${scans.length}`,
          takenAt: takenAt.toISOString(),
          meal,
          served,
          dishes,
          source: "sample",
        });
      }
    }
  }
  return scans;
}
