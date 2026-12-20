"use client";

import { RISK_STYLE, ZONES, ZONE_NAME, worstRisk } from "@/lib/dewguard";
import { DewGuard } from "@/lib/useDewGuard";
import { RiskBadge, Section, fmt, timeAgo } from "./ui";

export function Overview({ dg }: { dg: DewGuard }) {
  const list = ZONES.map((z) => dg.zones[z.id]).filter(Boolean) as NonNullable<(typeof dg.zones)[keyof typeof dg.zones]>[];
  const active = dg.stale ? 0 : list.length;
  const overall = list.length ? worstRisk(list.map((z) => z.risk)) : null;
  const highCount = list.filter((z) => z.risk === "HIGH" || z.risk === "CRITICAL").length;
  const avg = (k: "air" | "rh" | "dewPoint") => (list.length ? list.reduce((s, z) => s + z[k], 0) / list.length : undefined);
  const worstZone = list.length ? list.reduce((a, b) => (b.margin < a.margin ? b : a)) : null;
  const os = overall ? RISK_STYLE[overall] : null;

  return (
    <Section id="overview" title="Venue overview">
      <div className="grid overflow-hidden rounded-md border border-line bg-card lg:grid-cols-12">
        {/* Primary status column with a crisp vertical accent bar */}
        <div className="relative flex flex-col justify-between border-b border-line p-5 lg:col-span-5 lg:border-b-0 lg:border-r">
          {os && <span className={`absolute inset-y-0 left-0 w-1 ${os.accent}`} aria-hidden />}

          <div className="pl-1">
            <div className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">Overall status</div>
            {overall && os && worstZone ? (
              <>
                <div className={`mt-1.5 text-3xl font-semibold tracking-tight ${os.text}`}>{os.label} risk</div>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                  Most exposed zone is <span className="font-medium text-ink">{ZONE_NAME[worstZone.zone]}</span> with a{" "}
                  <span className="font-mono text-ink">{fmt(worstZone.margin, 2, "°C")}</span> dew margin.
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-subtle">{worstZone.recommendation}</p>
              </>
            ) : (
              <div className="mt-2 text-lg font-medium text-ink-subtle">Waiting for sensor readings…</div>
            )}
          </div>

          <div className="mt-5 border-t border-line pl-1 pt-3.5">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-ink-subtle">Recent transitions</div>
            {dg.alerts.length === 0 ? (
              <div className="text-xs text-ink-subtle">No risk alerts recorded yet.</div>
            ) : (
              <ul className="space-y-2">
                {dg.alerts.slice(0, 3).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-ink">{ZONE_NAME[a.zone]}</span>
                    <span className="flex shrink-0 items-center gap-2.5">
                      <RiskBadge risk={a.to} />
                      <span className="w-14 text-right font-mono text-[11px] text-ink-subtle">{timeAgo(a.timestamp, dg.now)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Hairline 2×2 KPI matrix */}
        <div className="grid grid-cols-2 divide-x divide-y divide-line lg:col-span-7">
          <Metric
            label="Active nodes"
            value={`${active} / 4`}
            note={dg.stale ? "No recent packets" : `${dg.messageCount} packets received`}
          />
          <Metric
            label="High / critical zones"
            value={String(highCount)}
            note="Margin at or below 2 °C"
            tone={highCount > 0 ? "text-rust-dark" : undefined}
          />
          <Metric label="Avg air temperature" value={fmt(avg("air"), 1, "°C")} note="Across reporting zones" />
          <Metric
            label="Avg relative humidity"
            value={fmt(avg("rh"), 0, "%")}
            note={`Dew point ${fmt(avg("dewPoint"), 1, "°C")}`}
          />
        </div>
      </div>
    </Section>
  );
}

function Metric({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: string }) {
  return (
    <div className="flex flex-col justify-between p-5">
      <div className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">{label}</div>
      <div className={`my-2 font-mono text-3xl font-semibold tracking-tight tabular-nums ${tone ?? "text-ink"}`}>{value}</div>
      {note && <div className="text-xs text-ink-subtle">{note}</div>}
    </div>
  );
}
