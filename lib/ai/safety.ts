import { WATER_HINT } from "./rules/keywords";

/**
 * Fixed, reviewed safety steps for "happening today". Generated in code, never
 * by the model. No providers, no phone numbers.
 */
export function planForToday(category: string | null, text: string): string[] {
  const water = WATER_HINT.test(text) || category === "plumbing" || category === "water_purifier";
  if (category === "electrical") {
    return [
      "Switch off the MCB or main switch for that area.",
      "Don't touch exposed wires, or switches that are wet.",
      "Keep children and pets away, and keep the area dry.",
    ];
  }
  if (water) {
    return [
      "Close the water valve or tap that feeds it.",
      "Switch off the appliance at the wall only if your hands and the floor are dry.",
      "Mop up standing water and keep the area dry.",
    ];
  }
  if (category === "ac") {
    return [
      "Switch off the AC at the wall switch.",
      "Put a bucket or towel under any dripping water.",
      "Keep the area dry and keep children and pets away.",
    ];
  }
  return [
    "Switch off the appliance or fixture if it is safe to do so.",
    "Keep children and pets away from the area.",
    "Keep the area dry and clear until it is checked.",
  ];
}
