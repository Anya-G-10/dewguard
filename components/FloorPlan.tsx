"use client";

import { RISK_STYLE, ZONES, ZoneId } from "@/lib/dewguard";
import { DewGuard } from "@/lib/useDewGuard";
import { RiskBadge, Section, fmt } from "./ui";

const ZONE_META = Object.fromEntries(ZONES.map((z) => [z.id, z])) as Record<ZoneId, (typeof ZONES)[number]>;

export function FloorPlan({ dg }: { dg: DewGuard }) {
  function renderZone(id: ZoneId, extraClass: string, detailNote: string) {
    const meta = ZONE_META[id];
    const s = dg.zones[id];
    const pred = dg.predictions[id];
    const style = s ? RISK_STYLE[s.risk] : null;
    const isCritical = s?.risk === "CRITICAL";

    return (
      <a
        href="#zones"
        key={id}
        className={`group relative flex flex-col justify-between rounded-sm border-2 p-3.5 transition-colors ${
          style
            ? `${style.border} ${style.bg} ${isCritical ? "animate-critical-flash" : ""}`
            : "border-dashed border-line-strong bg-mist/60"
        } ${extraClass}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-ink group-hover:underline">{meta.name}</div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-ink-subtle">
              {meta.node} · {detailNote}
            </div>
          </div>
          {s ? <RiskBadge risk={s.risk} /> : <span className="font-mono text-[10px] text-ink-subtle">offline</span>}
        </div>

        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-ink-subtle">Margin </span>
            <span className={`font-mono text-lg font-semibold tabular-nums ${style?.text ?? "text-ink-subtle"}`}>
              {fmt(s?.margin, 2, "°C")}
            </span>
          </div>
          {pred && (pred.status === "falling" || pred.status === "wet") && (
            <span className={`font-mono text-[11px] font-medium ${pred.status === "wet" ? "text-wine-dark" : "text-rust-dark"}`}>
              {pred.status === "wet" ? "Wet now" : pred.minutes !== null && pred.minutes <= 180 ? `~${pred.minutes < 1 ? "<1" : Math.round(pred.minutes)} min est.` : "Slow drop"}
            </span>
          )}
        </div>
      </a>
    );
  }

  return (
    <Section
      id="floorplan"
      title="Venue floor plan"
      subtitle="Top-down zone risk map · pulsing outline indicates critical risk"
    >
      <div className="rounded-md border border-line bg-card p-5">
        {/* Site header / compass */}
        <div className="mb-3 flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-ink-subtle">
          <span>Outdoor lawn perimeter</span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden>
              <path d="M5 0l3 8-3-2-3 2 3-8z" />
            </svg>
            North · stage facing audience
          </span>
        </div>

        {/* Architectural top-down grid */}
        <div className="rounded-sm border border-line-strong bg-mist/50 p-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:grid-rows-[minmax(130px,auto)_minmax(150px,auto)]">
            {/* Walkway runs along the west/left side connecting entry to stage */}
            {renderZone(
              "walkway",
              "md:col-span-3 md:row-span-2",
              "Entry corridor",
            )}

            {/* Main stage centered across top */}
            {renderZone(
              "main_stage",
              "md:col-span-6 md:row-span-1",
              "Elevated deck",
            )}

            {/* AV booth right wing beside stage */}
            {renderZone(
              "av_equipment",
              "md:col-span-3 md:row-span-2",
              "FOH & racks",
            )}

            {/* Guest seating in front of stage */}
            {renderZone(
              "guest_seating",
              "md:col-span-6 md:row-span-1",
              "Open lawn",
            )}
          </div>
        </div>

        {/* Map legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-subtle">
          <div className="flex flex-wrap items-center gap-3.5">
            {(["LOW", "MODERATE", "HIGH", "CRITICAL"] as const).map((r) => (
              <span key={r} className="inline-flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-[2px] ${RISK_STYLE[r].accent}`} aria-hidden />
                {RISK_STYLE[r].label}
              </span>
            ))}
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider">Click any zone to jump to readings</span>
        </div>
      </div>
    </Section>
  );
}
