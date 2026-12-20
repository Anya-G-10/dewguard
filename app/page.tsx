"use client";

import { Header } from "@/components/Header";
import { StatusBanner } from "@/components/StatusBanner";
import { Overview } from "@/components/Overview";
import { FloorPlan } from "@/components/FloorPlan";
import { ZoneCards } from "@/components/ZoneCards";
import { Analytics } from "@/components/Analytics";
import { AlertsPanel } from "@/components/AlertsPanel";
import { SimulationPanel } from "@/components/SimulationPanel";
import { useDewGuard } from "@/lib/useDewGuard";

export default function Home() {
  const dg = useDewGuard();
  return (
    <div className="min-h-screen bg-mist text-ink">
      <Header dg={dg} />
      <main className="mx-auto max-w-6xl space-y-10 px-5 py-6">
        <StatusBanner dg={dg} />
        <Overview dg={dg} />
        <FloorPlan dg={dg} />
        <ZoneCards dg={dg} />
        <Analytics dg={dg} />
        <AlertsPanel dg={dg} />
        <SimulationPanel dg={dg} />
      </main>
      <footer className="border-t border-line bg-card/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-4 text-xs text-ink-subtle">
          <span>DewGuard · Dew point calculated with the Magnus formula (prototype thresholds).</span>
          <a
            href="https://wokwi.com/projects/483932940902861825"
            target="_blank"
            rel="noreferrer"
            className="text-ink-muted underline decoration-line-strong underline-offset-2 hover:text-steel-dark"
          >
            Open Wokwi ESP32 simulator
          </a>
        </div>
      </footer>
    </div>
  );
}
