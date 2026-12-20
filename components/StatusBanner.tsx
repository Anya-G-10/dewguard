"use client";

import { RISK_STYLE, ZONES, ZONE_NAME, worstRisk } from "@/lib/dewguard";
import { DewGuard } from "@/lib/useDewGuard";

export function StatusBanner({ dg }: { dg: DewGuard }) {
  const list = ZONES.map((z) => dg.zones[z.id]).filter(Boolean) as NonNullable<(typeof dg.zones)[keyof typeof dg.zones]>[];
  const openAlerts = dg.alerts.filter((a) => !a.acknowledged && a.kind === "escalation").length;

  if (list.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-card px-4 py-2.5 text-xs text-ink-muted">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-brass" aria-hidden />
          <span className="font-mono font-semibold uppercase tracking-wide text-ink">Venue: Waiting for readings</span>
        </div>
        <span className="text-ink-subtle">Start the Wokwi ESP32 simulation or switch to Demo mode</span>
      </div>
    );
  }

  const overall = worstRisk(list.map((z) => z.risk));
  const worstZone = list.reduce((a, b) => (b.margin < a.margin ? b : a));
  const style = RISK_STYLE[overall];

  // Find the soonest falling ETA across all zones that aren't wet yet
  const soonest = ZONES.map((z) => ({ zone: z.id, pred: dg.predictions[z.id] }))
    .filter((item) => item.pred?.status === "falling" && item.pred.minutes !== null && item.pred.minutes <= 180)
    .sort((a, b) => (a.pred!.minutes ?? Infinity) - (b.pred!.minutes ?? Infinity))[0];

  const isCritical = overall === "CRITICAL";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3 ${
        isCritical
          ? "animate-critical-flash border-wine-dark bg-wine text-white"
          : `${style.border} ${style.bg} text-ink`
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${isCritical ? "bg-white" : style.dot}`}
          aria-hidden
        />
        <span className={`font-mono text-sm font-semibold uppercase tracking-wide ${isCritical ? "text-white" : style.text}`}>
          {overall === "LOW"
            ? "Venue: Low — all zones clear"
            : `Venue: ${overall}, ${ZONE_NAME[worstZone.zone]}`}
        </span>
        {soonest && !isCritical && (
          <span className="font-mono text-xs text-ink-muted">
            · {ZONE_NAME[soonest.zone]}: {soonest.pred!.label}
          </span>
        )}
        {isCritical && (
          <span className="text-xs text-white/90">· {worstZone.recommendation}</span>
        )}
      </div>

      {openAlerts > 0 && (
        <a
          href="#alerts"
          className={`shrink-0 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
            isCritical
              ? "border-white/40 bg-white/15 text-white hover:bg-white/25"
              : "border-line-strong bg-card text-ink hover:border-steel"
          }`}
        >
          {openAlerts} unacknowledged
        </a>
      )}
    </div>
  );
}
