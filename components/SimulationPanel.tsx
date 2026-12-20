"use client";

import { useState } from "react";
import { SCENARIOS, ScenarioId } from "@/lib/simulator";
import { DewGuard, MQTT_TOPIC, MQTT_URL } from "@/lib/useDewGuard";
import { Section } from "./ui";

interface CloudStatus {
  loading: boolean;
  text: string;
}

export function SimulationPanel({ dg }: { dg: DewGuard }) {
  const live = dg.mode === "live";
  const [cloud, setCloud] = useState<CloudStatus>({ loading: false, text: "Not checked" });

  async function checkCloudHistory() {
    setCloud({ loading: true, text: "Checking /api/history…" });
    try {
      const res = await fetch("/api/history?limit=20");
      const data = await res.json();
      if (!data.configured) {
        setCloud({ loading: false, text: "Not configured locally" });
      } else if (data.error) {
        setCloud({ loading: false, text: `Error: ${data.error}` });
      } else {
        setCloud({
          loading: false,
          text: `${data.region} — ${data.readings.length} readings, ${data.alerts.length} alerts`,
        });
      }
    } catch {
      setCloud({ loading: false, text: "Failed to reach /api/history" });
    }
  }

  return (
    <Section id="simulation" title="Controls & diagnostics">
      <div className="grid overflow-hidden rounded-md border border-line bg-card lg:grid-cols-12">
        <div className="border-b border-line p-5 lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">Input source</div>
          <div className="mt-2.5 divide-y divide-line overflow-hidden rounded-sm border border-line">
            {(["live", "demo"] as const).map((m) => {
              const active = dg.mode === m;
              return (
                <button
                  key={m}
                  onClick={() => dg.switchMode(m)}
                  className={`flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors ${
                    active ? "bg-mist/80" : "bg-card hover:bg-mist/40"
                  }`}
                >
                  <span
                    className={`mt-1 h-2 w-2 shrink-0 rounded-full ${active ? "bg-steel" : "border border-line-strong"}`}
                    aria-hidden
                  />
                  <span>
                    <span className="block text-xs font-semibold text-ink">
                      {m === "live" ? "Wokwi ESP32 (MQTT)" : "Local demo simulator"}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-ink-subtle">
                      {m === "live" ? "Live sensor feed via EMQX broker" : "Offline scenario generator"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex gap-2">
            <button
              onClick={() => dg.setRunning(true)}
              disabled={dg.running}
              className="flex-1 rounded-sm border border-moss-dark bg-moss px-2.5 py-1.5 text-xs font-medium text-white hover:bg-moss-dark disabled:cursor-not-allowed disabled:opacity-40"
            >
              Start
            </button>
            <button
              onClick={() => dg.setRunning(false)}
              disabled={!dg.running}
              className="flex-1 rounded-sm border border-line-strong bg-mist px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-mist-deep disabled:cursor-not-allowed disabled:opacity-40"
            >
              Pause
            </button>
            <button
              onClick={dg.reset}
              className="flex-1 rounded-sm border border-line-strong bg-card px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="p-5 lg:col-span-8">
          {live ? (
            <>
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">MQTT connection</div>
              <dl className="mt-2.5 divide-y divide-line border-y border-line text-xs">
                <Row k="Broker">
                  <span className="font-mono text-ink">{MQTT_URL}</span>
                </Row>
                <Row k="Topic">
                  <span className="font-mono text-ink">{MQTT_TOPIC}</span>
                </Row>
                <Row k="Status">
                  <span className="font-medium text-ink">{dg.conn}</span>
                  {dg.connError && <span className="ml-2 text-wine-dark">({dg.connError})</span>}
                </Row>
                <Row k="Device">
                  <span className="font-mono text-ink">{dg.deviceId ?? "—"}</span>
                </Row>
                <Row k="Messages">
                  <span className="font-mono tabular-nums text-ink">{dg.messageCount}</span>
                </Row>
                <Row k="DynamoDB">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-ink-muted">{cloud.text}</span>
                    <button
                      onClick={checkCloudHistory}
                      disabled={cloud.loading}
                      className="rounded-sm border border-line-strong bg-mist px-2 py-0.5 text-[11px] font-medium text-ink hover:border-steel disabled:opacity-50"
                    >
                      {cloud.loading ? "Checking…" : "Check"}
                    </button>
                  </div>
                </Row>
              </dl>
              <p className="mt-3 text-xs leading-relaxed text-ink-subtle">
                Start the ESP32 simulation in Wokwi, wait for the serial monitor to report MQTT connected, then adjust any
                DHT22 or DS18B20 slider to push a zone across thresholds.
              </p>
            </>
          ) : (
            <>
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">Demo scenarios</div>
              <div className="mt-2.5 divide-y divide-line overflow-hidden rounded-sm border border-line">
                {(Object.keys(SCENARIOS) as ScenarioId[]).map((id) => {
                  const s = SCENARIOS[id];
                  const on = dg.scenario === id;
                  return (
                    <button
                      key={id}
                      onClick={() => dg.setScenario(id)}
                      className={`flex w-full items-center justify-between gap-4 px-3.5 py-3 text-left transition-colors ${
                        on ? "bg-steel/10" : "bg-card hover:bg-mist/50"
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-ink">
                          <span className="mr-1.5 font-mono text-steel-dark">{id}</span>
                          {s.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-ink-subtle">{s.desc}</div>
                      </div>
                      <span
                        className={`shrink-0 rounded-sm px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                          on ? "bg-steel text-white" : "text-ink-subtle"
                        }`}
                      >
                        {on ? "Active" : "Select"}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-subtle">
                Readings ease gradually toward the selected target. Walkways run coolest; AV enclosures run warmest.
              </p>
            </>
          )}
        </div>
      </div>
    </Section>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-center gap-3 py-2">
      <dt className="text-ink-subtle">{k}</dt>
      <dd className="min-w-0 break-all">{children}</dd>
    </div>
  );
}
