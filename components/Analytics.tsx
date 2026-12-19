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

const AXIS = { stroke: "#475569", tick: { fill: "#94a3b8", fontSize: 11 } };
const GRID = <CartesianGrid stroke="#1e293b" vertical={false} />;
const TOOLTIP = {
  contentStyle: { background: "#0f172a", border: "1px solid #334155", borderRadius: 8, fontSize: 12 },
  labelStyle: { color: "#cbd5e1" },
  itemStyle: { color: "#e2e8f0" },
  cursor: { stroke: "#64748b", strokeDasharray: "3 3" },
};
// validated categorical slots (dark): blue, orange
const SERIES_1 = "#338ced";
const SERIES_2 = "#e76624";

export function Analytics({ dg }: { dg: DewGuard }) {
  const h = dg.history;
  const margins = h.flatMap((p) => ZONES.map((z) => p[`margin_${z.id}`] as number)).filter((v) => Number.isFinite(v));
  const yMin = Math.floor(Math.min(-1, ...margins));
  const yMinE = yMin % 2 === 0 ? yMin : yMin - 1;
  const yMax = Math.ceil(Math.max(6, ...margins));
  const yMaxE = yMax % 2 === 0 ? yMax : yMax + 1;
  const ticks: number[] = [];
  for (let t = yMinE; t <= yMaxE; t += 2) ticks.push(t);

  const current = ZONES.map((z) => ({
    name: z.name,
    "Surface temp": dg.zones[z.id]?.surface,
    "Dew point": dg.zones[z.id]?.dewPoint,
  }));

  return (
    <Section id="analytics" title="Historical analytics" subtitle={`Last ${h.length} readings${h.length > 1 ? ` · ${Math.round((h[h.length - 1].t - h[0].t) / 1000)}s window` : ""}`}>
      {h.length < 2 ? (
        <Card>
          <div className="py-10 text-center text-slate-500">Collecting data — charts appear after a few readings.</div>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card>
            <div className="mb-1 font-medium text-slate-200">Dew-margin trend by zone</div>
            <div className="mb-3 text-xs text-slate-500">
              Below 0°C = surface at or under dew point (condensation). Shaded bands: red ≤0, orange 0–2, yellow 2–4.
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {ZONES.map((z) => (
                <div key={z.id}>
                  <div className="mb-1 text-sm text-slate-300">{z.name}</div>
                  <div className="h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={h} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                        <ReferenceArea y1={yMinE} y2={0} fill="#ef4444" fillOpacity={0.1} />
                        <ReferenceArea y1={0} y2={2} fill="#f97316" fillOpacity={0.08} />
                        <ReferenceArea y1={2} y2={4} fill="#eab308" fillOpacity={0.06} />
                        {GRID}
                        <XAxis dataKey="time" {...AXIS} minTickGap={40} />
                        <YAxis domain={[yMinE, yMaxE]} ticks={ticks} interval={0} {...AXIS} unit="°" />
                        <ReferenceLine y={0} stroke="#f87171" strokeDasharray="4 3" />
                        <Tooltip {...TOOLTIP} formatter={(v) => [`${Number(v).toFixed(2)} °C`, "Dew margin"]} />
                        <Line type="monotone" dataKey={`margin_${z.id}`} stroke={SERIES_1} strokeWidth={2} dot={false} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <div className="mb-2 font-medium text-slate-200">Temperature over time</div>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={h} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    {GRID}
                    <XAxis dataKey="time" {...AXIS} minTickGap={40} />
                    <YAxis {...AXIS} unit="°" domain={["auto", "auto"]} />
                    <Tooltip {...TOOLTIP} formatter={(v, n) => [`${Number(v).toFixed(1)} °C`, n]} />
                    <Legend wrapperStyle={{ fontSize: 12, color: "#cbd5e1" }} />
                    <Line name="Avg air temp" type="monotone" dataKey="avgAir" stroke={SERIES_1} strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line name="Avg dew point" type="monotone" dataKey="avgDew" stroke={SERIES_2} strokeWidth={2} strokeDasharray="5 3" dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <div className="mb-2 font-medium text-slate-200">Relative humidity over time</div>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={h} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    {GRID}
                    <XAxis dataKey="time" {...AXIS} minTickGap={40} />
                    <YAxis {...AXIS} unit="%" domain={[0, 100]} />
                    <Tooltip {...TOOLTIP} formatter={(v) => [`${Number(v).toFixed(0)} %`, "Avg humidity"]} />
                    <Line type="monotone" dataKey="avgRh" stroke={SERIES_1} strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <Card>
            <div className="mb-1 font-medium text-slate-200">Surface temperature vs dew point (now)</div>
            <div className="mb-2 text-xs text-slate-500">When the orange bar is taller than the blue one, that surface is wet.</div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={current} margin={{ top: 4, right: 8, left: -18, bottom: 0 }} barGap={2}>
                  {GRID}
                  <XAxis dataKey="name" {...AXIS} />
                  <YAxis {...AXIS} unit="°" />
                  <Tooltip {...TOOLTIP} cursor={{ fill: "#1e293b" }} formatter={(v, n) => [`${Number(v).toFixed(1)} °C`, n]} />
                  <Legend wrapperStyle={{ fontSize: 12, color: "#cbd5e1" }} />
                  <Bar dataKey="Surface temp" fill={SERIES_1} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="Dew point" fill={SERIES_2} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}
    </Section>
  );
}
