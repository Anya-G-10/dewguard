// Built-in demo simulator (backup when Wokwi / MQTT is not available).
// Produces the same payload shape as the ESP32 firmware.

import { RawReading, ZoneId, ZONES, round } from "./dewguard";

export type ScenarioId = "A" | "B" | "C";

export const SCENARIOS: Record<
  ScenarioId,
  { name: string; desc: string; air: number; rh: number; surface: number }
> = {
  A: { name: "Normal winter night", desc: "16°C · 55% RH · mostly low risk", air: 16, rh: 55, surface: 14 },
  B: { name: "Increasing humidity", desc: "12°C · 85% RH · several zones high", air: 12, rh: 85, surface: 11 },
  C: { name: "Critical conditions", desc: "9°C · 95% RH · surfaces below dew point", air: 9, rh: 95, surface: 7.5 },
};

// Each zone behaves differently: walkways (ground) run coldest, AV gear runs warmest.
const SURFACE_OFFSET: Record<ZoneId, number> = {
  walkway: -1.0,
  guest_seating: -0.3,
  main_stage: 0,
  av_equipment: 1.2,
};
const AIR_OFFSET: Record<ZoneId, number> = {
  walkway: -0.3,
  guest_seating: 0,
  main_stage: 0.2,
  av_equipment: 0.6,
};

export interface SimState {
  readings: Record<ZoneId, RawReading>;
}

export function initialSim(scenario: ScenarioId = "A"): SimState {
  const s = SCENARIOS[scenario];
  const readings = {} as Record<ZoneId, RawReading>;
  for (const z of ZONES) {
    readings[z.id] = {
      zone: z.id,
      air: s.air + AIR_OFFSET[z.id],
      rh: s.rh,
      surface: s.surface + SURFACE_OFFSET[z.id],
    };
  }
  return { readings };
}

const noise = (amp: number) => (Math.random() * 2 - 1) * amp;

/** One tick: move each reading ~15% of the way toward its scenario target, plus small noise. */
export function stepSim(state: SimState, scenario: ScenarioId, rate = 0.15): SimState {
  const s = SCENARIOS[scenario];
  const readings = {} as Record<ZoneId, RawReading>;
  for (const z of ZONES) {
    const cur = state.readings[z.id];
    const tAir = s.air + AIR_OFFSET[z.id];
    const tSurf = s.surface + SURFACE_OFFSET[z.id];
    readings[z.id] = {
      zone: z.id,
      air: round(cur.air + (tAir - cur.air) * rate + noise(0.08), 2),
      rh: round(Math.min(100, Math.max(5, cur.rh + (s.rh - cur.rh) * rate + noise(0.4))), 1),
      surface: round(cur.surface + (tSurf - cur.surface) * rate + noise(0.06), 2),
    };
  }
  return { readings };
}
