"use client";

import { DewGuard, MQTT_TOPIC } from "@/lib/useDewGuard";
import { SCENARIOS, ScenarioId } from "@/lib/simulator";
import { timeAgo } from "./ui";

const NAV = [
  ["overview", "Overview"],
  ["zones", "Zones"],
  ["analytics", "Analytics"],
  ["alerts", "Alerts"],
  ["simulation", "Simulation"],
] as const;

export function Header({ dg }: { dg: DewGuard }) {
  const live = dg.mode === "live";
  let status: { label: string; cls: string };
  if (!dg.running) status = { label: "Paused", cls: "bg-slate-500" };
  else if (live && dg.conn !== "connected")
    status = { label: dg.conn === "error" ? "Broker error" : "Connecting…", cls: "bg-yellow-400" };
  else if (dg.stale) status = { label: live ? "Waiting for ESP32" : "Starting…", cls: "bg-yellow-400" };
  else status = { label: live ? "Live · ESP32" : "Live · Demo sim", cls: "bg-emerald-400 animate-pulse" };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-sky-500/20 text-sky-300">💧</div>
          <div>
            <div className="font-bold leading-tight text-slate-100">DewGuard</div>
            <div className="text-[11px] leading-tight text-slate-400">Condensation-risk monitor</div>
          </div>
        </div>

        <nav className="hidden gap-1 md:flex">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="rounded-md px-2.5 py-1 text-sm text-slate-300 hover:bg-slate-800 hover:text-white">
              {label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <span className={`h-2.5 w-2.5 rounded-full ${status.cls}`} />
            {status.label}
            {dg.lastMessageAt && (
              <span className="text-xs text-slate-500">· {timeAgo(dg.lastMessageAt, dg.now)}</span>
            )}
          </div>
          <div className="flex rounded-lg border border-slate-700 p-0.5 text-sm" role="tablist" aria-label="Data source">
            {(["live", "demo"] as const).map((m) => (
              <button
                key={m}
                onClick={() => dg.switchMode(m)}
                className={`rounded-md px-3 py-1 ${dg.mode === m ? "bg-sky-600 text-white" : "text-slate-300 hover:text-white"}`}
              >
                {m === "live" ? "Wokwi live" : "Demo"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* compact control strip, always visible for the demo */}
      <div className="border-t border-slate-800/70">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2 text-sm">
          <button
            onClick={() => dg.setRunning(!dg.running)}
            className={`rounded-md px-3 py-1 font-medium ${dg.running ? "bg-slate-800 text-slate-100 hover:bg-slate-700" : "bg-emerald-600 text-white hover:bg-emerald-500"}`}
          >
            {dg.running ? "❚❚ Pause" : "▶ Start"}
          </button>
          <button onClick={dg.reset} className="rounded-md bg-slate-800 px-3 py-1 text-slate-100 hover:bg-slate-700">
            ↺ Reset
          </button>
          <span className="mx-1 h-5 w-px bg-slate-700" />
          {live ? (
            <span className="text-xs text-slate-400">
              Topic <code className="text-slate-300">{MQTT_TOPIC}</code> · change sensor sliders in Wokwi to drive the readings
            </span>
          ) : (
            (Object.keys(SCENARIOS) as ScenarioId[]).map((id) => (
              <button
                key={id}
                onClick={() => dg.setScenario(id)}
                className={`rounded-md border px-3 py-1 ${
                  dg.scenario === id ? "border-sky-500 bg-sky-500/15 text-sky-200" : "border-slate-700 text-slate-300 hover:border-slate-500"
                }`}
              >
                {id} · {SCENARIOS[id].name}
              </button>
            ))
          )}
        </div>
      </div>
    </header>
  );
}
