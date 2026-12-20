"use client";

import { RISK_STYLE, ZONE_NAME } from "@/lib/dewguard";
import { DewGuard } from "@/lib/useDewGuard";
import { RiskBadge, Section, fmt, timeAgo } from "./ui";

export function AlertsPanel({ dg }: { dg: DewGuard }) {
  const openCount = dg.alerts.filter((a) => !a.acknowledged).length;

  return (
    <Section
      id="alerts"
      title="Alerts"
      right={
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-ink-subtle">
            {openCount} open · {dg.alerts.length} total
          </span>
          {openCount > 1 && (
            <button
              onClick={dg.acknowledgeAllAlerts}
              className="rounded-sm border border-line-strong bg-card px-2 py-0.5 text-[11px] font-medium text-ink transition-colors hover:border-steel hover:bg-mist"
            >
              Acknowledge all
            </button>
          )}
        </div>
      }
    >
      <div className="overflow-hidden rounded-md border border-line bg-card">
        {dg.alerts.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-ink-subtle">
            No alerts yet. Events appear automatically when a zone changes risk level.
          </div>
        ) : (
          <ul className="max-h-[26rem] divide-y divide-line overflow-y-auto">
            {dg.alerts.map((a) => {
              const s = RISK_STYLE[a.to];
              const recovered = a.kind === "recovery";
              return (
                <li
                  key={a.id}
                  className={`relative flex flex-wrap items-start justify-between gap-4 px-5 py-3.5 transition-colors ${
                    a.acknowledged ? "bg-mist/40" : "bg-card"
                  }`}
                >
                  <span
                    className={`absolute inset-y-0 left-0 w-[3px] ${a.acknowledged ? "bg-line-strong" : s.accent}`}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1 pl-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-sm font-medium ${a.acknowledged ? "text-ink-muted" : "text-ink"}`}>
                        {recovered ? "Recovered" : `${s.label} risk`} in {ZONE_NAME[a.zone]}
                      </span>
                      <RiskBadge risk={a.to} />
                      {a.from && (
                        <span className="text-[11px] text-ink-subtle">from {RISK_STYLE[a.from].label.toLowerCase()}</span>
                      )}
                      <span className="font-mono text-[11px] text-ink-subtle">
                        {new Date(a.timestamp).toLocaleTimeString()} ({timeAgo(a.timestamp, dg.now)})
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">
                      {a.margin <= 0
                        ? `Surface (${fmt(a.surface, 1, "°C")}) at or below dew point (${fmt(a.dewPoint, 1, "°C")}).`
                        : `Surface is ${fmt(a.margin, 2, "°C")} above dew point (${fmt(a.dewPoint, 1, "°C")}).`}{" "}
                      {a.recommendation}
                    </p>
                  </div>

                  <div className="shrink-0 self-center">
                    {a.acknowledged ? (
                      <span className="inline-flex items-center gap-1.5 rounded-sm border border-moss/35 bg-moss/10 px-2 py-1 text-[11px] font-medium text-moss-dark">
                        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                          <path d="M2 6.5l2.5 2.5 5.5-6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        Staff notified
                        {a.acknowledgedAt && (
                          <span className="font-mono text-[10px] text-moss-dark/80">
                            {new Date(a.acknowledgedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        )}
                      </span>
                    ) : (
                      <button
                        onClick={() => dg.acknowledgeAlert(a.id)}
                        className="rounded-sm border border-line-strong bg-card px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:border-steel hover:bg-mist"
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Section>
  );
}
