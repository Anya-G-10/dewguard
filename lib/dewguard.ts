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

export interface DewPrediction {
  status: "wet" | "falling" | "stable" | "rising" | "insufficient";
  minutes: number | null; // estimated minutes until margin reaches 0 °C
  ratePerMin: number | null; // °C per minute (negative = falling)
  label: string;
}

/**
 * Estimate minutes until condensation (dew margin <= 0 °C) using ordinary
 * least-squares linear regression over recent (timestamp_ms, margin) samples.
 */
export function estimateDewEta(samples: { t: number; margin: number }[]): DewPrediction {
  if (samples.length === 0) {
    return { status: "insufficient", minutes: null, ratePerMin: null, label: "Waiting for trend" };
  }
  const latest = samples[samples.length - 1];
  if (latest.margin <= 0) {
    return { status: "wet", minutes: 0, ratePerMin: null, label: "At or below dew point now" };
  }
  const spanMin = (latest.t - samples[0].t) / 60000;
  if (samples.length < 3 || spanMin < 0.05) {
    return { status: "insufficient", minutes: null, ratePerMin: null, label: "Collecting trend…" };
  }

  const t0 = samples[0].t;
  const xs = samples.map((s) => (s.t - t0) / 60000);
  const ys = samples.map((s) => s.margin);
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    num += dx * (ys[i] - meanY);
    den += dx * dx;
  }
  const slope = den > 0 ? num / den : 0; // °C / min

  if (slope < -0.05) {
    const minutes = latest.margin / Math.abs(slope);
    if (minutes <= 180) {
      const display = minutes < 1 ? "< 1 min" : `~${Math.round(minutes)} min`;
      return {
        status: "falling",
        minutes: round(minutes, 1),
        ratePerMin: round(slope, 2),
        label: `Dew expected in ${display} (est.)`,
      };
    }
    return {
      status: "falling",
      minutes: round(minutes, 1),
      ratePerMin: round(slope, 2),
      label: "Dropping slowly (> 3 h, est.)",
    };
  }
  if (slope > 0.05) {
    return { status: "rising", minutes: null, ratePerMin: round(slope, 2), label: "Margin rising" };
  }
  return { status: "stable", minutes: null, ratePerMin: round(slope, 2), label: "Stable margin" };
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
  { label: string; text: string; bg: string; border: string; accent: string; dot: string; hex: string }
> = {
  LOW: {
    label: "Low",
    text: "text-moss-dark",
    bg: "bg-moss/8",
    border: "border-moss/35",
    accent: "bg-moss",
    dot: "bg-moss",
    hex: "#4E8D6E",
  },
  MODERATE: {
    label: "Moderate",
    text: "text-brass-dark",
    bg: "bg-brass/10",
    border: "border-brass/45",
    accent: "bg-brass",
    dot: "bg-brass",
    hex: "#D4A53C",
  },
  HIGH: {
    label: "High",
    text: "text-rust-dark",
    bg: "bg-rust/9",
    border: "border-rust/40",
    accent: "bg-rust",
    dot: "bg-rust",
    hex: "#C8693A",
  },
  CRITICAL: {
    label: "Critical",
    text: "text-wine-dark",
    bg: "bg-wine/9",
    border: "border-wine/45",
    accent: "bg-wine",
    dot: "bg-wine",
    hex: "#A8323E",
  },
};

export const ZONE_COLOR: Record<ZoneId, string> = {
  main_stage: "#5B7F95",
  guest_seating: "#4E8D6E",
  walkway: "#C8693A",
  av_equipment: "#D4A53C",
};
