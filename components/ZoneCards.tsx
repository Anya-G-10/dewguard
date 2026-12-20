"use client";

import { RISK_STYLE, ZONES } from "@/lib/dewguard";
import { DewGuard } from "@/lib/useDewGuard";
import { RiskBadge, Section, fmt } from "./ui";

export function ZoneCards({ dg }: { dg: DewGuard }) {
  return (
    <Section id="zones" title="Zones" subtitle="Dew margin equals surface temperature minus dew point">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ZONES.map((z) => {
          const s = dg.zones[z.id];
          const pred = dg.predictions[z.id];
          const style = s ? RISK_STYLE[s.risk] : null;
          // margin scale: -2..8 °C mapped to 0..100%
          const pct = s ? Math.min(100, Math.max(0, ((s.margin + 2) / 10) * 100)) : 0;
          const predTone =
            pred?.status === "wet"
              ? "text-wine-dark font-medium"
              : pred?.status === "falling" && pred.minutes !== null && pred.minutes <= 180
                ? "text-rust-dark font-medium"
                : "text-ink-subtle";
          return (
            <article
              key={z.id}
              className={`relative flex flex-col overflow-hidden rounded-md border bg-card ${
                s?.risk === "CRITICAL" ? "border-wine/60 animate-critical-flash" : "border-line"
              }`}
            >
              <span className={`h-[3px] w-full ${style?.accent ?? "bg-line"}`} aria-hidden />

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">{z.name}</h3>
                    <div className="font-mono text-[11px] text-ink-subtle">{z.node}</div>
                  </div>
                  {s ? <RiskBadge risk={s.risk} /> : <span className="font-mono text-[11px] text-ink-subtle">offline</span>}
                </div>

                <div className="mt-5">
                  <div className="text-[11px] uppercase tracking-wider text-ink-subtle">Dew margin</div>
                  <div className={`mt-0.5 font-mono text-[28px] font-semibold leading-tight tabular-nums ${style?.text ?? "text-ink-subtle"}`}>
                    {fmt(s?.margin, 2, "°C")}
                  </div>

                  {/* Dew-expected prediction line */}
                  <div className={`mt-1 flex items-center justify-between gap-2 text-[11px] ${predTone}`}>
                    <span>{pred ? pred.label : "Waiting for trend"}</span>
                    {pred?.ratePerMin !== null && pred?.ratePerMin !== undefined && (
                      <span className="shrink-0 font-mono text-[10px] text-ink-subtle">
                        {pred.ratePerMin > 0 ? "+" : ""}
                        {pred.ratePerMin.toFixed(2)}°/m
                      </span>
                    )}
                  </div>

                  {/* Linear gauge with fixed 0, 2, 4 °C threshold ticks */}
                  <div className="relative mt-2.5 h-1.5 w-full bg-mist-deep">
                    <div
                      className={`h-full transition-all duration-300 ${style?.accent ?? ""}`}
                      style={{ width: `${pct}%` }}
                    />
                    {[0, 2, 4].map((t) => (
                      <span
                        key={t}
                        className="absolute -top-0.5 h-2.5 w-px bg-ink-subtle/70"
                        style={{ left: `${((t + 2) / 10) * 100}%` }}
                        aria-hidden
                      />
                    ))}
                  </div>
                  <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-subtle">
                    <span>-2</span>
                    <span>0</span>
                    <span>2</span>
                    <span>4</span>
                    <span>8°C</span>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 divide-x divide-y divide-line border-t border-line text-xs">
                  <Reading label="Air" value={fmt(s?.air, 1, "°C")} />
                  <Reading label="Humidity" value={fmt(s?.rh, 0, "%")} />
                  <Reading label="Surface" value={fmt(s?.surface, 1, "°C")} />
                  <Reading label="Dew point" value={fmt(s?.dewPoint, 1, "°C")} />
                </dl>

                <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-ink-muted">
                  {s?.recommendation ?? "Waiting for data from this node."}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </Section>
  );
}

function Reading({ label, value }: { label: string; value: string }) {
  return (
    <div className="py-2 pr-2 odd:pr-2 even:pl-3">
      <dt className="text-[10px] uppercase tracking-wider text-ink-subtle">{label}</dt>
      <dd className="mt-0.5 font-mono text-[13px] font-medium tabular-nums text-ink">{value}</dd>
    </div>
  );
}
