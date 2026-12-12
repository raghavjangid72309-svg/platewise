import type { Meal } from "./menu";

export type DishLeftover = {
  dishId: string; // a MENU id, or "other"
  leftoverFraction: number; // 0 = fully eaten, 1 = untouched serving
};

export type PlateScan = {
  id: string;
  takenAt: string; // ISO timestamp
  meal: Meal;
  served: string[]; // dish ids on the menu for this meal
  dishes: DishLeftover[];
  note?: string;
  source: "camera" | "sample";
};

export type AnalyzeResponse =
  | { ok: true; dishes: DishLeftover[]; plateEmpty: boolean; note: string }
  | { ok: false; error: string };
