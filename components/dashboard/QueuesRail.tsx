type Queues = { needs_human: number; calling: number; waiting: number; closed: number; all: number };
type Kpis = { resolutionRate: number; avgHelga: number | null; readbackAccuracy: number | null };
export type QueueKey = keyof Queues;

const cpLabel = (k: string) =>
  k === "unassigned" ? "Unassigned" : k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function QueuesRail({
  queues,
  counterparties,
  kpis,
  active,
  onSelect,
}: {
  queues: Queues;
  counterparties: Record<string, number>;
  kpis: Kpis;
  active: QueueKey;
  onSelect: (key: QueueKey) => void;
}) {
  const rows: { key: QueueKey; label: string; value: number; dot: string; hot?: boolean }[] = [
    { key: "needs_human", label: "Needs human", value: queues.needs_human, dot: "bg-amber", hot: queues.needs_human > 0 },
    { key: "calling", label: "Calling", value: queues.calling, dot: "bg-voltage" },
    { key: "waiting", label: "Waiting", value: queues.waiting, dot: "bg-blue" },
    { key: "closed", label: "Closed", value: queues.closed, dot: "bg-green" },
    { key: "all", label: "All cases", value: queues.all, dot: "bg-ink-faint" },
  ];
  const fleet: { label: string; value: string; color: string }[] = [
    {
      label: "Resolution",
      value: `${kpis.resolutionRate}%`,
      color: kpis.resolutionRate > 0 ? "text-ink-dim" : "text-escalate",
    },
    { label: "Avg Helga", value: kpis.avgHelga != null ? `${kpis.avgHelga}/10` : "—", color: "text-amber" },
    {
      label: "Readback",
      value: kpis.readbackAccuracy != null ? `${kpis.readbackAccuracy}%` : "—",
      color: "text-ink-dim",
    },
  ];

  return (
    <div className="flex flex-col gap-[3px] border-r border-hairline p-4">
      <div className="mb-2 px-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
        Queues
      </div>
      {rows.map((r) => {
        const isActive = r.key === active;
        return (
          <button
            key={r.key}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(r.key)}
            className={`flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-left transition-colors ${
              isActive ? "bg-ink/10" : r.hot ? "bg-amber/10" : "hover:bg-ink/5"
            }`}
          >
            <span className={`h-[7px] w-[7px] rounded-full ${r.dot}`} />
            <span
              className={`flex-1 text-[13px] ${
                isActive || r.hot ? "font-medium text-ink" : "text-ink-dim"
              }`}
            >
              {r.label}
            </span>
            {r.hot ? (
              <span className="rounded bg-amber px-1.5 font-mono text-[11px] font-semibold text-black">
                {r.value}
              </span>
            ) : (
              <span className="font-mono text-[11px] text-ink-faint">{r.value}</span>
            )}
          </button>
        );
      })}

      <div className="mb-2 mt-[18px] px-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
        Counterparty
      </div>
      {Object.entries(counterparties).map(([key, n]) => (
        <div key={key} className="flex items-center gap-2.5 px-2.5 py-[7px] text-[12.5px] text-ink-dim">
          <span className="flex-1">{cpLabel(key)}</span>
          <span className="font-mono text-[11px] text-ink-faint">{n}</span>
        </div>
      ))}

      <div className="flex-1" />
      <div className="rounded-lg border border-hairline bg-panel p-3">
        <div className="mb-2 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
          Fleet today
        </div>
        {fleet.map((f, i) => (
          <div
            key={f.label}
            className={`flex justify-between text-xs text-ink-dim ${i < 2 ? "mb-1" : ""}`}
          >
            <span>{f.label}</span>
            <span className={`font-mono ${f.color}`}>{f.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
