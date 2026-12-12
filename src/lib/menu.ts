// The mess menu PlateWise knows about. Edit this to match your own kitchen.
// portionKg: weight of one standard serving as it leaves the counter.
// costPerKg: what the kitchen spends to make 1 kg (ingredients + fuel), in ₹.
export type Dish = {
  id: string;
  name: string;
  portionKg: number;
  costPerKg: number;
};

export const MENU: Dish[] = [
  { id: "rice", name: "Steamed rice", portionKg: 0.2, costPerKg: 60 },
  { id: "roti", name: "Roti / chapati", portionKg: 0.12, costPerKg: 70 },
  { id: "dal", name: "Dal", portionKg: 0.18, costPerKg: 90 },
  { id: "rajma", name: "Rajma", portionKg: 0.15, costPerKg: 140 },
  { id: "paneer", name: "Paneer curry", portionKg: 0.12, costPerKg: 320 },
  { id: "sabzi", name: "Mixed veg sabzi", portionKg: 0.12, costPerKg: 110 },
  { id: "aloo", name: "Aloo sabzi", portionKg: 0.12, costPerKg: 80 },
  { id: "curd", name: "Curd / raita", portionKg: 0.08, costPerKg: 90 },
  { id: "salad", name: "Salad", portionKg: 0.05, costPerKg: 60 },
  { id: "kheer", name: "Kheer / sweet", portionKg: 0.08, costPerKg: 180 },
];

export const DISH_BY_ID = Object.fromEntries(MENU.map((d) => [d.id, d]));

// Average greenhouse-gas footprint of wasted cooked food (kg CO2e per kg),
// a conservative figure from FAO food-wastage footprint estimates.
export const CO2_PER_KG = 2.5;

export const MEALS = ["breakfast", "lunch", "dinner"] as const;
export type Meal = (typeof MEALS)[number];
