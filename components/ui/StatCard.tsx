export function StatCard({
  label,
  value,
  trend,
  highlight = false,
}: {
  label: string;
  value: string;
  trend?: { dir: "up" | "down" | "flat"; text: string };
  highlight?: boolean;
}) {
  const arrow = trend ? { up: "▲", down: "▼", flat: "—" }[trend.dir] : null;
  return (
    <div className={`rounded-card border bg-white p-4 ${highlight ? "border-voltage/60" : "border-hairline"}`}>
      <div className="text-xs uppercase tracking-wider text-ink/50">{label}</div>
      <div className="mt-2 font-display text-3xl font-semibold tabular tracking-tight">{value}</div>
      {trend ? (
        <div className="mt-1 text-xs text-ink/50">
          <span className="font-mono">{arrow}</span> {trend.text}
        </div>
      ) : null}
    </div>
  );
}
