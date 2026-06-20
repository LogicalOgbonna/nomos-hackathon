import { Fragment } from "react";
import type { TranscriptTurn } from "@/lib/types";

// Side-by-side German ↔ English transcript (spec §9.1). Aligned by index;
// each turn shows its role (agent/clerk), visually distinguished.

function roleLabel(role: TranscriptTurn["role"]): string {
  return role === "agent" ? "Agent" : "Clerk";
}

function Turn({ turn }: { turn: TranscriptTurn | undefined }) {
  if (!turn) {
    return <div className="min-h-[2.5rem] bg-paper" aria-hidden />;
  }
  const isAgent = turn.role === "agent";
  return (
    <div
      className={`border-l-2 px-3 py-2 ${
        isAgent ? "border-ink bg-neutral-100" : "border-neutral-300 bg-paper"
      }`}
    >
      <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-widest text-neutral-500">
        {roleLabel(turn.role)}
      </div>
      <div className="text-sm leading-snug text-ink">{turn.text}</div>
    </div>
  );
}

export function TranscriptColumns({
  transcriptDe,
  transcriptEn,
}: {
  transcriptDe: TranscriptTurn[];
  transcriptEn: TranscriptTurn[];
}) {
  const rowCount = Math.max(transcriptDe.length, transcriptEn.length);

  if (rowCount === 0) {
    return (
      <div className="border border-dashed border-neutral-400 bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">
        No transcript available for this call.
      </div>
    );
  }

  const rows = Array.from({ length: rowCount }, (_, i) => i);

  return (
    <div className="grid grid-cols-2 gap-px border border-ink bg-ink">
      <div className="bg-paper px-3 py-2 text-xs font-semibold uppercase tracking-widest text-neutral-600">
        German
      </div>
      <div className="bg-paper px-3 py-2 text-xs font-semibold uppercase tracking-widest text-neutral-600">
        English
      </div>
      {rows.map((i) => (
        <Fragment key={i}>
          <Turn turn={transcriptDe[i]} />
          <Turn turn={transcriptEn[i]} />
        </Fragment>
      ))}
    </div>
  );
}
