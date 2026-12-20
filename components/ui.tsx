import { Risk, RISK_STYLE } from "@/lib/dewguard";

export function RiskBadge({ risk, size = "sm" }: { risk: Risk; size?: "sm" | "lg" }) {
  const s = RISK_STYLE[risk];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border ${s.border} ${s.bg} ${s.text} font-medium tracking-wide uppercase ${
        size === "lg" ? "px-2.5 py-1 text-xs" : "px-1.5 py-0.5 text-[11px] leading-none"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />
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
    <section id={id} className="scroll-mt-32">
      <div className="mb-3.5 flex flex-wrap items-end justify-between gap-2 border-b border-line pb-2.5">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-ink-subtle">{subtitle}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-md border border-line bg-card p-5 ${className}`}>{children}</div>;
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
