import { helgaDisplay } from "@/lib/ui/derive";
import type { Scorecard } from "@/lib/types";

export type NeedsHumanItem = {
  id: string;
  title: string;
  intent: string;
  status: string;
  counterparty: string | null;
  createdAt: string;
  helga: Scorecard | null;
  callCount: number;
};

const ago = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

export function NeedsHumanList({
  title = "Needs human",
  dot = "bg-amber",
  emptyText = "All clear — nothing waiting.",
  items,
  selectedId,
  onSelect,
}: {
  title?: string;
  dot?: string;
  emptyText?: string;
  items: NeedsHumanItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex min-h-0 flex-col border-r border-hairline">
      <div className="flex shrink-0 items-center gap-2.5 border-b border-hairline px-5 py-3.5">
        <div className="text-sm font-semibold text-ink">{title}</div>
        <div className="font-mono text-[11px] text-ink-faint">{items.length} cases · oldest first</div>
      </div>
      <div className="flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-faint">{emptyText}</div>
        ) : (
          items.map((row) => {
            const selected = row.id === selectedId;
            const h = helgaDisplay(row.helga);
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => onSelect(row.id)}
                className={`flex w-full gap-[13px] border-b border-hairline px-5 py-[15px] text-left ${
                  selected ? "border-l-2 border-l-amber bg-raised" : "border-l-2 border-l-transparent"
                }`}
              >
                <span className={`mt-1.5 h-[7px] w-[7px] shrink-0 rounded-full ${dot}`} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 text-sm font-semibold text-ink">{row.title}</div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="whitespace-nowrap font-mono text-[10px] text-ink-faint">
                      {row.id}
                    </span>
                    <span className="rounded border border-amber/40 px-1.5 py-px font-mono text-[10px] capitalize text-amber">
                      {row.intent.replace(/_/g, " ")}
                    </span>
                    <span className="text-[11.5px] capitalize text-ink-faint">
                      {(row.counterparty ?? "unassigned").replace(/_/g, " ")}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-ink-faint">Helga</span>
                    <span className={`rounded border border-${h.color}/40 px-1.5 font-mono text-[11px] text-${h.color}`}>
                      {h.value}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-ink-faint">
                    {row.callCount} call{row.callCount === 1 ? "" : "s"}
                  </span>
                  <span className="font-mono text-[10px] text-ink-faint">{ago(row.createdAt)}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
