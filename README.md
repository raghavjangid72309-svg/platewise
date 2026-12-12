# PlateWise

**Cook what students actually eat.** PlateWise photographs plates at a college mess tray-return counter, uses AI vision to measure what was left on each one, and tells the kitchen exactly which dishes to cook less of.

Built for **Arbiter Hacks V1, Theme Track: Rethinking Waste**.

**Live demo:** https://platewise-d4ii.onrender.com (free hosting: the first visit after a quiet spell takes about 50 seconds to wake up)

## The waste problem (Theme Track paragraph)

Indian college messes cook for hundreds of students per meal, and a large share of that food comes back on plates and goes in the bin. Kitchens cook the same quantities every week because nobody measures *which* dishes come back and *when*. PlateWise targets this cooked-food plate waste. It measures waste per plate in grams, per dish and per weekday, and turns that into a concrete "cook X kg less" number for each dish. We measure success by weighing the mess's food-waste bin for one week before and one week after the kitchen follows PlateWise's suggestions: the target is **at least 20% less food wasted per student-meal**, with no rise in complaints about food running out. PlateWise's own grams-per-plate trend gives a daily check between weigh-ins.

## What it does

1. **Scan.** Staff set today's menu once, then photograph each returned plate (a phone on a stand above the counter works).
2. **Measure.** Google Gemini (vision) identifies every dish left on the plate and estimates how much of a serving remains. Staff can correct any estimate with a slider before saving.
3. **Report.** The kitchen report shows grams wasted per plate, projected kg/day, ₹/month and CO₂/month, the strongest weekday pattern ("Rajma comes back 48% uneaten on Tuesdays"), and a per-dish *cook less next week* table with the money it saves.
4. **Export.** Every scan downloads as CSV for before/after analysis.

## How it's built

- **Next.js 16** (App Router, TypeScript, Tailwind CSS 4)
- **Google Gemini Flash vision** via `@google/genai`, with a JSON response schema (checked again with Zod) so each plate returns clean JSON: dish id + leftover fraction. Runs on Google AI Studio's free tier
- Waste maths in `src/lib/stats.ts`: grams = serving weight × leftover fraction; per-dish waste rate is measured across every plate where that dish was served; recommended cut = 80% of measured waste (keeps a buffer for seconds)
- Scans are stored in the browser (localStorage), so a pilot needs no account or database
- The dashboard opens with clearly labelled **sample data** until the first real plate is scanned

```
src/
  app/page.tsx            kitchen report
  app/scan/page.tsx       plate scanner
  app/api/analyze/route.ts  photo -> Gemini -> leftovers JSON
  lib/analyze.ts          Gemini prompt + schema
  lib/stats.ts            waste, cost, CO2, recommendations, patterns
  lib/menu.ts             menu, serving sizes, costs (edit for your mess)
```

## Run it

```bash
npm install
echo 'GEMINI_API_KEY=your-key-here' > .env.local   # free key from aistudio.google.com
npm run dev
```

Open http://localhost:3000. Use `/scan` on a phone on the same Wi-Fi (http://<your-laptop-ip>:3000/scan) to photograph plates.

Edit `src/lib/menu.ts` to match your mess's dishes, serving sizes and costs.

## What's next

- Fixed camera that captures plates automatically when a tray is set down
- Shared database so several counters and the kitchen see one report
- Weekly WhatsApp summary to the mess committee
- Link to attendance so cooking quantities follow expected head-count, not habit
- Route the unavoidable surplus to food-donation NGOs

## Assumptions

- CO₂ uses 2.5 kg CO₂e per kg of wasted cooked food (conservative, from FAO food-wastage footprint estimates).
- Costs per kg in `menu.ts` are example values; replace them with your kitchen's numbers.
