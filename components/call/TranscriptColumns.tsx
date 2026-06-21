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
        isAgent ? "border-voltage bg-raised" : "border-line2 bg-panel"
      }`}
    >
      <div
        className={`mb-0.5 text-[10px] font-semibold uppercase tracking-widest ${
          isAgent ? "text-voltage" : "text-ink-faint"
        }`}
      >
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
      <div className="border border-dashed border-line2 bg-panel px-4 py-6 text-center text-sm text-ink-faint">
        No transcript available for this call.
      </div>
    );
  }

  const rows = Array.from({ length: rowCount }, (_, i) => i);

  return (
    <div className="grid grid-cols-2 gap-px border border-hairline bg-hairline">
      <div className="bg-panel px-3 py-2 text-xs font-semibold uppercase tracking-widest text-ink-faint">
        German
      </div>
      <div className="bg-panel px-3 py-2 text-xs font-semibold uppercase tracking-widest text-ink-faint">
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
