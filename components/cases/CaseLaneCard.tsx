import { pipsFromScorecard } from "@/lib/ui/derive";
import type { Scorecard } from "@/lib/types";

export type BoardCall = { id: string; status: string; scorecard: Scorecard | null };
export type BoardCase = {
  id: string;
  title?: string;
  description?: string | null;
  intent: string;
  status: string;
  currentCounterpartyType: string | null;
  calls?: BoardCall[];
};

function latestScorecard(calls?: BoardCall[]): Scorecard | null {
  if (!calls || calls.length === 0) return null;
  return calls[calls.length - 1]?.scorecard ?? null;
}

export function CaseLaneCard({
  data,
  selected,
  onSelect,
}: {
  data: BoardCase;
  selected: boolean;
  onSelect: () => void;
}) {
  const sc = latestScorecard(data.calls);
  const pips = pipsFromScorecard(sc);
  const win = sc?.winCondition;
  const glyph = win === undefined || win === null ? "" : win ? "✓" : "✗";
  const glyphColor = win ? "text-voltage" : "text-escalate";

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`block w-full rounded-lg border bg-panel p-2.5 text-left ${
        selected ? "border-amber" : "border-line2 hover:border-ink-dim"
      }`}
    >
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className="whitespace-nowrap font-mono text-[10px] text-ink-faint">{data.id}</span>
        {glyph && <span className={`text-[10px] ${glyphColor}`}>{glyph}</span>}
      </div>
      <div className="mb-1.5 text-[12.5px] font-medium capitalize leading-tight text-ink">
        {data.title || data.intent.replace(/_/g, " ")}
      </div>
      {pips && (
        <div className="mb-1.5 flex gap-[2.5px]">
          {pips.map((p) => (
            <span
              key={p.letter}
              className={`h-[13px] w-[13px] rounded-sm ${
                p.ok ? "bg-green/20" : "border border-escalate/45"
              }`}
            />
          ))}
        </div>
      )}
      <div className="text-[10.5px] capitalize text-ink-faint">
        {(data.currentCounterpartyType ?? "—").replace(/_/g, " ")} · {data.intent.replace(/_/g, " ")}
      </div>
    </button>
  );
}
