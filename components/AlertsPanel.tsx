"use client";

import { RISK_STYLE, ZONE_NAME } from "@/lib/dewguard";
import { DewGuard } from "@/lib/useDewGuard";
import { Card, RiskBadge, Section, fmt, timeAgo } from "./ui";

export function AlertsPanel({ dg }: { dg: DewGuard }) {
  return (
    <Section
      id="alerts"
      title="Alerts & recommendations"
      subtitle="Raised automatically when a zone's risk level rises (or recovers)"
      right={<span className="text-sm text-slate-400">{dg.alerts.length} alerts</span>}
    >
      <Card className="p-0">
        {dg.alerts.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No alerts yet. Switch to scenario B or C to trigger some.</div>
        ) : (
          <ul className="max-h-[28rem] divide-y divide-slate-800 overflow-y-auto">
            {dg.alerts.map((a) => {
              const s = RISK_STYLE[a.to];
              const recovered = a.kind === "recovery";
              return (
                <li key={a.id} className={`flex gap-3 p-4 ${recovered ? "" : s.bg}`}>
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${s.dot}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-semibold ${s.text}`}>
                        {recovered ? "Recovered" : `${s.label} alert`} — {ZONE_NAME[a.zone]}
                      </span>
                      <RiskBadge risk={a.to} />
                      {a.from && <span className="text-xs text-slate-500">from {RISK_STYLE[a.from].label}</span>}
                      <span className="ml-auto text-xs text-slate-500">
                        {new Date(a.timestamp).toLocaleTimeString()} · {timeAgo(a.timestamp, dg.now)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-400">
                      {a.margin <= 0
                        ? `Surface (${fmt(a.surface, 1, "°C")}) has reached or fallen below the dew point (${fmt(a.dewPoint, 1, "°C")}).`
                        : `Surface is ${fmt(a.margin, 2, "°C")} above the dew point (${fmt(a.dewPoint, 1, "°C")}).`}
                    </p>
                    <p className="mt-1 text-sm text-slate-200">
                      <span className="font-medium">Recommended action:</span> {a.recommendation}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </Section>
  );
}
