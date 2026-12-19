"use client";

import { RISK_STYLE, ZONES } from "@/lib/dewguard";
import { DewGuard } from "@/lib/useDewGuard";
import { RiskBadge, Section, fmt } from "./ui";

export function ZoneCards({ dg }: { dg: DewGuard }) {
  return (
    <Section id="zones" title="Zone monitoring" subtitle="One sensor node per zone · dew margin = surface temp − dew point">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ZONES.map((z) => {
          const s = dg.zones[z.id];
          const style = s ? RISK_STYLE[s.risk] : null;
          // margin gauge: -2..8 °C mapped to 0..100%
          const pct = s ? Math.min(100, Math.max(0, ((s.margin + 2) / 10) * 100)) : 0;
          return (
            <div
              key={z.id}
              className={`rounded-xl border p-4 transition-colors ${style ? `${style.border} ${style.bg}` : "border-slate-800 bg-slate-900/70"} ${
                s?.risk === "CRITICAL" ? "shadow-[0_0_24px_-6px_rgba(239,68,68,0.6)]" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-100">{z.name}</div>
                  <div className="text-xs text-slate-500">{z.node}</div>
                </div>
                {s ? <RiskBadge risk={s.risk} /> : <span className="text-xs text-slate-500">no data</span>}
              </div>

              <div className="mt-4">
                <div className="text-xs text-slate-400">Dew margin</div>
                <div className={`text-3xl font-bold tabular-nums ${style?.text ?? "text-slate-500"}`}>{fmt(s?.margin, 2, "°C")}</div>
                <div className="relative mt-2 h-2 rounded-full bg-slate-800">
                  {/* threshold ticks at 0, 2, 4 °C */}
                  {[0, 2, 4].map((t) => (
                    <span key={t} className="absolute top-[-2px] h-3 w-px bg-slate-500" style={{ left: `${((t + 2) / 10) * 100}%` }} />
                  ))}
                  <div className={`h-2 rounded-full ${style?.dot ?? ""}`} style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                  <span>wet</span>
                  <span>0</span>
                  <span>2</span>
                  <span>4</span>
                  <span>safe</span>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                <Item k="Air temp" v={fmt(s?.air, 1, "°C")} />
                <Item k="Humidity" v={fmt(s?.rh, 0, "%")} />
                <Item k="Surface temp" v={fmt(s?.surface, 1, "°C")} />
                <Item k="Dew point" v={fmt(s?.dewPoint, 1, "°C")} />
              </dl>

              <div className="mt-4 rounded-lg bg-slate-950/60 p-2.5 text-sm text-slate-300">
                <span className="font-medium text-slate-100">Action: </span>
                {s?.recommendation ?? "—"}
              </div>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{k}</dt>
      <dd className="font-mono tabular-nums text-slate-200">{v}</dd>
    </div>
  );
}
