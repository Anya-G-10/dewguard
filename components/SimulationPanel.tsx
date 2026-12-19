"use client";

import { SCENARIOS, ScenarioId } from "@/lib/simulator";
import { DewGuard, MQTT_TOPIC, MQTT_URL } from "@/lib/useDewGuard";
import { Card, Section } from "./ui";

export function SimulationPanel({ dg }: { dg: DewGuard }) {
  const live = dg.mode === "live";
  return (
    <Section id="simulation" title="Simulation controls" subtitle="Choose the data source and drive the demo">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <div className="mb-3 font-medium text-slate-200">Data source</div>
          <div className="space-y-2">
            {(["live", "demo"] as const).map((m) => (
              <button
                key={m}
                onClick={() => dg.switchMode(m)}
                className={`w-full rounded-lg border p-3 text-left ${dg.mode === m ? "border-sky-500 bg-sky-500/10" : "border-slate-700 hover:border-slate-500"}`}
              >
                <div className="font-medium text-slate-100">{m === "live" ? "Wokwi ESP32 (live MQTT)" : "Built-in demo simulator"}</div>
                <div className="text-xs text-slate-400">
                  {m === "live" ? "4 × DHT22 + 4 × DS18B20 virtual sensors via HiveMQ" : "Scenario-driven readings, works offline"}
                </div>
              </button>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => dg.setRunning(true)}
              disabled={dg.running}
              className="flex-1 rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              ▶ Start
            </button>
            <button
              onClick={() => dg.setRunning(false)}
              disabled={!dg.running}
              className="flex-1 rounded-md bg-slate-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              ❚❚ Pause
            </button>
            <button onClick={dg.reset} className="flex-1 rounded-md bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700">
              ↺ Reset
            </button>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          {live ? (
            <>
              <div className="mb-2 font-medium text-slate-200">Live ESP32 connection</div>
              <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-slate-500">Broker</dt>
                <dd className="font-mono text-slate-300">{MQTT_URL}</dd>
                <dt className="text-slate-500">Topic</dt>
                <dd className="font-mono text-slate-300">{MQTT_TOPIC}</dd>
                <dt className="text-slate-500">Status</dt>
                <dd className="text-slate-300">{dg.conn}</dd>
                <dt className="text-slate-500">Device</dt>
                <dd className="text-slate-300">{dg.deviceId ?? "—"}</dd>
                <dt className="text-slate-500">Messages</dt>
                <dd className="text-slate-300">{dg.messageCount}</dd>
              </dl>
              <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-slate-400">
                <li>Open the Wokwi project and press ▶ to start the ESP32.</li>
                <li>Wait for “MQTT connected” in the Wokwi serial monitor.</li>
                <li>Click a DHT22 or DS18B20 and drag its sliders: raise humidity or drop a surface temp to push that zone toward Critical.</li>
              </ol>
            </>
          ) : (
            <>
              <div className="mb-3 font-medium text-slate-200">Scenarios</div>
              <div className="grid gap-3 sm:grid-cols-3">
                {(Object.keys(SCENARIOS) as ScenarioId[]).map((id) => {
                  const s = SCENARIOS[id];
                  const on = dg.scenario === id;
                  return (
                    <button
                      key={id}
                      onClick={() => dg.setScenario(id)}
                      className={`rounded-lg border p-3 text-left ${on ? "border-sky-500 bg-sky-500/10" : "border-slate-700 hover:border-slate-500"}`}
                    >
                      <div className="text-xs text-slate-500">Scenario {id}</div>
                      <div className="font-medium text-slate-100">{s.name}</div>
                      <div className="mt-1 text-xs text-slate-400">{s.desc}</div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-slate-500">
                Readings drift gradually toward the selected scenario. Each zone has its own surface behaviour: walkways run
                coldest, AV equipment warmest.
              </p>
            </>
          )}
        </Card>
      </div>
    </Section>
  );
}
