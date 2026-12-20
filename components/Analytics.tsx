"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ZONES } from "@/lib/dewguard";
import { DewGuard } from "@/lib/useDewGuard";
import { Card, Section } from "./ui";

const AXIS = {
  stroke: "#b6c2bc",
  tick: { fill: "#4c5c62", fontSize: 10, fontFamily: "var(--font-ibm-plex-mono), monospace" },
};
const GRID = <CartesianGrid stroke="#e4e9e6" vertical={false} />;
const TOOLTIP = {
  contentStyle: {
    background: "#ffffff",
    border: "1px solid #b6c2bc",
    borderRadius: 4,
    fontSize: 12,
    boxShadow: "none",
  },
  labelStyle: { color: "#1f2a2e", fontWeight: 600, fontFamily: "var(--font-ibm-plex-mono), monospace", fontSize: 11 },
  itemStyle: { color: "#4c5c62" },
  cursor: { stroke: "#5b7f95", strokeDasharray: "3 3" },
};
const SERIES_1 = "#5b7f95"; // Steel
const SERIES_2 = "#c8693a"; // Rust

export function Analytics({ dg }: { dg: DewGuard }) {
  const h = dg.history;
  const margins = h.flatMap((p) => ZONES.map((z) => p[`margin_${z.id}`] as number)).filter((v) => Number.isFinite(v));
  const yMin = Math.floor(Math.min(-1, ...margins));
  const yMinE = yMin % 2 === 0 ? yMin : yMin - 1;
  const yMax = Math.ceil(Math.max(6, ...margins));
  const yMaxE = yMax % 2 === 0 ? yMax : yMax + 1;
  const range = yMaxE - yMinE;
  const step = range > 40 ? 20 : range > 20 ? 10 : range > 12 ? 4 : 2;
  const ticks: number[] = [];
  for (let t = yMinE; t <= yMaxE; t += step) ticks.push(t);

  const current = ZONES.map((z) => ({
    name: z.name,
    "Surface temp": dg.zones[z.id]?.surface,
    "Dew point": dg.zones[z.id]?.dewPoint,
  }));

  return (
    <Section
      id="analytics"
      title="Trends"
      subtitle={
        h.length > 1
          ? `${h.length} samples over the last ${Math.round((h[h.length - 1].t - h[0].t) / 1000)}s`
          : "Waiting for at least 2 samples"
      }
    >
      {h.length < 2 ? (
        <Card>
          <div className="py-10 text-center text-xs text-ink-subtle">Charts appear once two or more readings arrive.</div>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Dew margin by zone</h3>
              <div className="flex items-center gap-3 text-[11px] text-ink-subtle">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 bg-wine/40" aria-hidden /> ≤ 0°C critical
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 bg-rust/35" aria-hidden /> 0–2°C high
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 bg-brass/40" aria-hidden /> 2–4°C moderate
                </span>
              </div>
            </div>
            <div className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
              {ZONES.map((z) => (
                <div key={z.id}>
                  <div className="mb-1.5 text-xs font-medium text-ink-muted">{z.name}</div>
                  <div className="h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={h} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                        <ReferenceArea y1={yMinE} y2={0} fill="#a8323e" fillOpacity={0.11} />
                        <ReferenceArea y1={0} y2={2} fill="#c8693a" fillOpacity={0.09} />
                        <ReferenceArea y1={2} y2={4} fill="#d4a53c" fillOpacity={0.09} />
                        {GRID}
                        <XAxis dataKey="time" {...AXIS} minTickGap={44} />
                        <YAxis domain={[yMinE, yMaxE]} ticks={ticks} interval={0} {...AXIS} unit="°" />
                        <ReferenceLine y={0} stroke="#a8323e" strokeDasharray="3 3" />
                        <Tooltip {...TOOLTIP} formatter={(v) => [`${Number(v).toFixed(2)} °C`, "Dew margin"]} />
                        <Line type="monotone" dataKey={`margin_${z.id}`} stroke={SERIES_1} strokeWidth={1.75} dot={false} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="mb-3 text-sm font-semibold text-ink">Air temperature &amp; dew point</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={h} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    {GRID}
                    <XAxis dataKey="time" {...AXIS} minTickGap={44} />
                    <YAxis {...AXIS} unit="°" domain={["auto", "auto"]} />
                    <Tooltip {...TOOLTIP} formatter={(v, n) => [`${Number(v).toFixed(1)} °C`, n]} />
                    <Legend wrapperStyle={{ fontSize: 11, color: "#4c5c62" }} />
                    <Line name="Avg air temp" type="monotone" dataKey="avgAir" stroke={SERIES_1} strokeWidth={1.75} dot={false} isAnimationActive={false} />
                    <Line name="Avg dew point" type="monotone" dataKey="avgDew" stroke={SERIES_2} strokeWidth={1.75} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h3 className="mb-3 text-sm font-semibold text-ink">Relative humidity</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={h} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    {GRID}
                    <XAxis dataKey="time" {...AXIS} minTickGap={44} />
                    <YAxis {...AXIS} unit="%" domain={[0, 100]} />
                    <Tooltip {...TOOLTIP} formatter={(v) => [`${Number(v).toFixed(0)} %`, "Avg humidity"]} />
                    <Line type="monotone" dataKey="avgRh" stroke={SERIES_1} strokeWidth={1.75} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <Card>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Surface temperature vs. dew point</h3>
              <span className="text-xs text-ink-subtle">Condensation occurs when rust exceeds steel</span>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={current} margin={{ top: 4, right: 8, left: -18, bottom: 0 }} barGap={3} maxBarSize={42}>
                  {GRID}
                  <XAxis dataKey="name" {...AXIS} />
                  <YAxis {...AXIS} unit="°" />
                  <Tooltip {...TOOLTIP} cursor={{ fill: "#eef1ef" }} formatter={(v, n) => [`${Number(v).toFixed(1)} °C`, n]} />
                  <Legend wrapperStyle={{ fontSize: 11, color: "#4c5c62" }} />
                  <Bar dataKey="Surface temp" fill={SERIES_1} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="Dew point" fill={SERIES_2} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}
    </Section>
  );
}
