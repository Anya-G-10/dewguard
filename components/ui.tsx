import { Risk, RISK_STYLE } from "@/lib/dewguard";

export function RiskBadge({ risk, size = "sm" }: { risk: Risk; size?: "sm" | "lg" }) {
  const s = RISK_STYLE[risk];
  const icon = risk === "CRITICAL" ? "⛔" : risk === "HIGH" ? "⚠" : risk === "MODERATE" ? "●" : "✓";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${s.border} ${s.bg} ${s.text} font-semibold ${
        size === "lg" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs"
      }`}
    >
      <span aria-hidden>{icon}</span>
      {s.label}
    </span>
  );
}

export function Section({
  id,
  title,
  subtitle,
  children,
  right,
}: {
  id: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-28">
      <div className="mb-3 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
          {subtitle && <p className="text-sm text-slate-400">{subtitle}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-slate-800 bg-slate-900/70 p-4 ${className}`}>{children}</div>;
}

export function fmt(n: number | undefined, d = 1, unit = "") {
  if (n === undefined || !Number.isFinite(n)) return "—";
  return `${n.toFixed(d)}${unit}`;
}

export function timeAgo(ts: number, now: number) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  return `${m}m ago`;
}
