// R5 — energy attribution. Never trust client-supplied kwh/tonne.
//   kwh_per_tonne = furnace_kwh / (tap_weight_kg / 1000)
// Inputs are integer kg + numeric kWh; output rounded to 2 decimals.

export interface EnergyAttribInputs {
  furnaceKwh: number;
  tapWeightKg: number;
}

export function kwhPerTonne({ furnaceKwh, tapWeightKg }: EnergyAttribInputs): number {
  if (tapWeightKg <= 0) {
    throw new Error("tap_weight_kg must be > 0 to attribute energy");
  }
  const tonnes = tapWeightKg / 1000;
  return Math.round((furnaceKwh / tonnes) * 100) / 100;
}
