"use client";

import { RISK_STYLE, ZONES, ZONE_NAME, worstRisk } from "@/lib/dewguard";
import { DewGuard } from "@/lib/useDewGuard";
import { Card, RiskBadge, Section, fmt, timeAgo } from "./ui";

export function Overview({ dg }: { dg: DewGuard }) {
  const list = ZONES.map((z) => dg.zones[z.id]).filter(Boolean) as NonNullable<(typeof dg.zones)[keyof typeof dg.zones]>[];
  const active = dg.stale ? 0 : list.length;
  const overall = list.length ? worstRisk(list.map((z) => z.risk)) : null;
  const highCount = list.filter((z) => z.risk === "HIGH" || z.risk === "CRITICAL").length;
  const avg = (k: "air" | "rh" | "dewPoint") => (list.length ? list.reduce((s, z) => s + z[k], 0) / list.length : undefined);
  const worstZone = list.length ? list.reduce((a, b) => (b.margin < a.margin ? b : a)) : null;
  const os = overall ? RISK_STYLE[overall] : null;

  return (
    <Section id="overview" title="Venue overview" subtitle="Live summary across all sensor nodes">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className={`lg:row-span-2 ${os ? `${os.border} ${os.bg}` : ""}`}>
          <div className="text-sm text-slate-400">Overall venue status</div>
          {overall && os ? (
            <>
              <div className={`mt-2 text-4xl font-bold ${os.text}`}>{os.label} risk</div>
              <div className="mt-3 text-sm text-slate-300">
                Most exposed: <span className="font-semibold text-slate-100">{ZONE_NAME[worstZone!.zone]}</span> — dew margin{" "}
                <span className="font-mono">{fmt(worstZone!.margin, 2, "°C")}</span>
              </div>
              <p className="mt-2 text-sm text-slate-400">{worstZone!.recommendation}</p>
            </>
          ) : (
            <div className="mt-2 text-2xl font-semibold text-slate-500">Waiting for readings…</div>
          )}
          <div className="mt-4 border-t border-slate-800 pt-3">
            <div className="mb-2 text-xs uppercase tracking-wide text-slate-500">Recent alerts</div>
            {dg.alerts.length === 0 ? (
              <div className="text-sm text-slate-500">No alerts yet.</div>
            ) : (
              <ul className="space-y-1.5">
                {dg.alerts.slice(0, 3).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate text-slate-200">{ZONE_NAME[a.zone]}</span>
                    <span className="flex items-center gap-2">
                      <RiskBadge risk={a.to} />
                      <span className="text-xs text-slate-500">{timeAgo(a.timestamp, dg.now)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Stat label="Active sensor nodes" value={`${active} / 4`} hint={dg.stale ? "No recent data" : `${dg.messageCount} readings received`} />
        <Stat
          label="High-risk zones"
          value={String(highCount)}
          hint="High or Critical"
          tone={highCount > 0 ? "text-orange-300" : undefined}
        />
        <Stat label="Avg ambient temperature" value={fmt(avg("air"), 1, "°C")} hint="Air, all zones" />
        <Stat label="Avg relative humidity" value={fmt(avg("rh"), 0, "%")} hint={`Avg dew point ${fmt(avg("dewPoint"), 1, "°C")}`} />
      </div>
    </Section>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <Card>
      <div className="text-sm text-slate-400">{label}</div>
      <div className={`mt-1 text-3xl font-bold tabular-nums ${tone ?? "text-slate-100"}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </Card>
  );
}
