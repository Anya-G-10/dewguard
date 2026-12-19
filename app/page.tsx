"use client";

import { Header } from "@/components/Header";
import { Overview } from "@/components/Overview";
import { ZoneCards } from "@/components/ZoneCards";
import { Analytics } from "@/components/Analytics";
import { AlertsPanel } from "@/components/AlertsPanel";
import { SimulationPanel } from "@/components/SimulationPanel";
import { useDewGuard } from "@/lib/useDewGuard";

export default function Home() {
  const dg = useDewGuard();
  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <Header dg={dg} />
      <main className="mx-auto max-w-7xl space-y-10 px-4 py-6">
        <Overview dg={dg} />
        <ZoneCards dg={dg} />
        <Analytics dg={dg} />
        <AlertsPanel dg={dg} />
        <SimulationPanel dg={dg} />
        <footer className="pb-6 text-center text-xs text-slate-600">
          DewGuard · dew point via Magnus formula · thresholds are prototype values, not certified safety limits
        </footer>
      </main>
    </div>
  );
}
