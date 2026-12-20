"use client";

import { DewGuard, MQTT_TOPIC } from "@/lib/useDewGuard";
import { SCENARIOS, ScenarioId } from "@/lib/simulator";
import { timeAgo } from "./ui";

const NAV = [
  ["overview", "Overview"],
  ["floorplan", "Floor plan"],
  ["zones", "Zones"],
  ["analytics", "Analytics"],
  ["alerts", "Alerts"],
  ["simulation", "Controls"],
] as const;

export function Header({ dg }: { dg: DewGuard }) {
  const live = dg.mode === "live";
  let status: { label: string; dot: string };
  if (!dg.running) status = { label: live ? "Source: Wokwi node (paused)" : "Source: Demo (paused)", dot: "bg-ink-subtle" };
  else if (live && dg.conn !== "connected")
    status = {
      label: dg.conn === "error" ? "Source: Wokwi node (error)" : "Source: Wokwi node (connecting)",
      dot: dg.conn === "error" ? "bg-wine" : "bg-brass",
    };
  else if (dg.stale)
    status = { label: live ? "Source: Wokwi node (waiting)" : "Source: Demo (starting)", dot: "bg-brass" };
  else status = { label: live ? "Source: Wokwi node (live)" : "Source: Demo simulator", dot: live ? "bg-moss" : "bg-steel" };

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-5 py-3">
        <a href="#overview" className="flex items-center gap-2.5">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            className="shrink-0 text-steel-dark"
            aria-hidden
          >
            <rect x="2" y="2" width="20" height="20" rx="4" stroke="currentColor" strokeWidth="1.75" />
            <path d="M12 6.5c2.2 2.8 4 5.1 4 7.1a4 4 0 1 1-8 0c0-2 1.8-4.3 4-7.1Z" fill="#5B7F95" />
          </svg>
          <div className="leading-none">
            <span className="text-[15px] font-semibold tracking-tight text-ink">DewGuard</span>
            <span className="ml-2 hidden text-xs text-ink-subtle sm:inline">Condensation monitor</span>
          </div>
        </a>

        <nav className="hidden gap-5 md:flex" aria-label="Primary">
          {NAV.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="text-[13px] font-medium text-ink-muted transition-colors hover:text-ink"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-sm border border-line bg-mist/60 px-2.5 py-1 text-xs">
            <span className={`h-2 w-2 rounded-full ${status.dot}`} />
            <span className="font-medium text-ink">{status.label}</span>
            {dg.lastMessageAt && (
              <span className="font-mono text-[11px] text-ink-subtle">{timeAgo(dg.lastMessageAt, dg.now)}</span>
            )}
          </div>

          <div
            className="flex rounded-sm border border-line-strong bg-mist p-0.5 text-xs font-medium"
            role="tablist"
            aria-label="Data source"
          >
            {(["live", "demo"] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={dg.mode === m}
                onClick={() => dg.switchMode(m)}
                className={`rounded-[3px] px-2.5 py-1 transition-colors ${
                  dg.mode === m ? "bg-card text-ink ring-1 ring-line" : "text-ink-muted hover:text-ink"
                }`}
              >
                {m === "live" ? "Wokwi live" : "Demo"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-line bg-mist/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-5 py-2 text-xs">
          <button
            onClick={() => dg.setRunning(!dg.running)}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-medium transition-colors ${
              dg.running
                ? "border-line-strong bg-card text-ink hover:bg-mist-deep"
                : "border-moss-dark bg-moss text-white hover:bg-moss-dark"
            }`}
          >
            {dg.running ? (
              <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
                <rect x="2" y="1.5" width="3" height="9" rx="0.5" />
                <rect x="7" y="1.5" width="3" height="9" rx="0.5" />
              </svg>
            ) : (
              <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
                <path d="M2.5 1.5l7.5 4.5-7.5 4.5V1.5z" />
              </svg>
            )}
            {dg.running ? "Pause" : "Resume"}
          </button>

          <button
            onClick={dg.reset}
            className="inline-flex items-center gap-1.5 rounded-sm border border-line-strong bg-card px-2.5 py-1 font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
              <path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9L2 6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M2 2.5V6h3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Reset
          </button>

          <span className="mx-1 h-4 w-px bg-line-strong" aria-hidden />

          {live ? (
            <span className="text-ink-subtle">
              Subscribed to <code className="font-mono text-ink">{MQTT_TOPIC}</code>
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(SCENARIOS) as ScenarioId[]).map((id) => (
                <button
                  key={id}
                  onClick={() => dg.setScenario(id)}
                  className={`rounded-sm border px-2.5 py-1 transition-colors ${
                    dg.scenario === id
                      ? "border-steel bg-steel text-white font-medium"
                      : "border-line-strong bg-card text-ink-muted hover:border-steel hover:text-ink"
                  }`}
                >
                  {id}: {SCENARIOS[id].name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
