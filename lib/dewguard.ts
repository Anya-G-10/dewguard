// DewGuard core logic: dew point, dew margin, risk, recommendations.
// Thresholds match the ESP32 firmware (Critical <= 0, High <= 2, Moderate <= 4).

export type ZoneId = "main_stage" | "guest_seating" | "walkway" | "av_equipment";
export type Risk = "LOW" | "MODERATE" | "HIGH" | "CRITICAL";

export const ZONES: { id: ZoneId; name: string; node: string }[] = [
  { id: "main_stage", name: "Main Stage", node: "Node 1" },
  { id: "guest_seating", name: "Guest Seating", node: "Node 2" },
  { id: "walkway", name: "Walkways", node: "Node 3" },
  { id: "av_equipment", name: "AV Equipment", node: "Node 4" },
];

export const ZONE_NAME: Record<ZoneId, string> = Object.fromEntries(
  ZONES.map((z) => [z.id, z.name]),
) as Record<ZoneId, string>;

export const RISK_ORDER: Risk[] = ["LOW", "MODERATE", "HIGH", "CRITICAL"];

/** Raw reading as published by the ESP32 (per zone). */
export interface RawReading {
  zone: ZoneId;
  air: number; // ambient temperature, °C
  rh: number; // relative humidity, %
  surface: number; // surface temperature, °C
}

export interface ZoneState extends RawReading {
  dewPoint: number;
  margin: number;
  risk: Risk;
  recommendation: string;
  timestamp: number;
}

/** Magnus formula. T in °C, RH in %. */
export function dewPoint(t: number, rh: number): number {
  const safeRh = Math.min(Math.max(rh, 0.1), 100);
  const gamma = Math.log(safeRh / 100) + (17.27 * t) / (237.7 + t);
  return (237.7 * gamma) / (17.27 - gamma);
}

export function classifyRisk(margin: number): Risk {
  if (margin <= 0) return "CRITICAL";
  if (margin <= 2) return "HIGH";
  if (margin <= 4) return "MODERATE";
  return "LOW";
}

const RECOMMENDATIONS: Record<ZoneId, Record<Risk, string>> = {
  main_stage: {
    LOW: "No action needed. Continue routine monitoring.",
    MODERATE: "Check stage flooring edges and keep equipment covers ready.",
    HIGH: "Inspect stage surfaces and protect exposed equipment.",
    CRITICAL: "Wipe down stage floor now, cover exposed gear and warn performers of slippery surfaces.",
  },
  guest_seating: {
    LOW: "No action needed. Continue routine monitoring.",
    MODERATE: "Check exposed chairs and prepare covers.",
    HIGH: "Cover unused chairs and keep towels ready for wiping seats.",
    CRITICAL: "Wipe and cover chairs immediately; consider moving guests under canopy.",
  },
  walkway: {
    LOW: "No action needed. Continue routine monitoring.",
    MODERATE: "Keep anti-slip mats on standby at entry points.",
    HIGH: "Inspect walkways for moisture and pre-position anti-slip mats.",
    CRITICAL: "Inspect for moisture and deploy anti-slip mats. Place wet-floor signage.",
  },
  av_equipment: {
    LOW: "No action needed. Continue routine monitoring.",
    MODERATE: "Verify AV enclosures are closed and cable joints are covered.",
    HIGH: "Check equipment enclosures and moisture protection.",
    CRITICAL: "Cover or power down exposed electronics; move sensitive gear to a sheltered area.",
  },
};

export function recommendationFor(zone: ZoneId, risk: Risk): string {
  return RECOMMENDATIONS[zone]?.[risk] ?? "Monitor this zone.";
}

export function processReading(r: RawReading, timestamp = Date.now()): ZoneState {
  const dp = dewPoint(r.air, r.rh);
  const margin = r.surface - dp;
  const risk = classifyRisk(margin);
  return {
    ...r,
    dewPoint: round(dp),
    margin: round(margin),
    risk,
    recommendation: recommendationFor(r.zone, risk),
    timestamp,
  };
}

export function round(n: number, d = 2): number {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

export function worstRisk(risks: Risk[]): Risk {
  return risks.reduce<Risk>(
    (w, r) => (RISK_ORDER.indexOf(r) > RISK_ORDER.indexOf(w) ? r : w),
    "LOW",
  );
}

export const RISK_STYLE: Record<
  Risk,
  { label: string; text: string; bg: string; border: string; dot: string; hex: string }
> = {
  LOW: { label: "Low", text: "text-emerald-300", bg: "bg-emerald-500/10", border: "border-emerald-500/40", dot: "bg-emerald-400", hex: "#34d399" },
  MODERATE: { label: "Moderate", text: "text-yellow-300", bg: "bg-yellow-500/10", border: "border-yellow-500/40", dot: "bg-yellow-400", hex: "#facc15" },
  HIGH: { label: "High", text: "text-orange-300", bg: "bg-orange-500/10", border: "border-orange-500/50", dot: "bg-orange-400", hex: "#fb923c" },
  CRITICAL: { label: "Critical", text: "text-red-300", bg: "bg-red-500/15", border: "border-red-500/60", dot: "bg-red-500", hex: "#f87171" },
};

export const ZONE_COLOR: Record<ZoneId, string> = {
  main_stage: "#60a5fa",
  guest_seating: "#c084fc",
  walkway: "#f472b6",
  av_equipment: "#2dd4bf",
};
