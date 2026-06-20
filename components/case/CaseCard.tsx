import Link from "next/link";
import type { Intent, Scorecard } from "@/lib/types";

// Mirrors lib/db/schema.ts (camelCase). API isn't built yet; these are the
// expected response shapes for a single call + case row.
interface CardCall {
  id: string;
  status: string;
  scorecard: Scorecard | null;
}

export interface CaseCardData {
  id: string;
  intent: Intent | string;
  status: string;
  currentCounterpartyType: string | null;
  title?: string;
  calls?: CardCall[];
}

function intentLabel(intent: string): string {
  return intent.replace(/_/g, " ");
}

function counterpartyLabel(type: string | null): string {
  if (!type) return "—";
  return type.replace(/_/g, " ");
}

// Derive the pass/fail glyph from the latest call's scorecard.winCondition.
function scorecardGlyph(calls?: CardCall[]): { glyph: string; className: string } | null {
  if (!calls || calls.length === 0) return null;
  const latest = calls[calls.length - 1];
  const win = latest?.scorecard?.winCondition;
  if (win === undefined || win === null) return null;
  return win
    ? { glyph: "✓", className: "text-emerald-600" }
    : { glyph: "✗", className: "text-red-600" };
}

export function CaseCard({ data }: { data: CaseCardData }) {
  const glyph = scorecardGlyph(data.calls);
  return (
    <Link
      href={`/cases/${data.id}`}
      className="block border border-neutral-300 bg-[var(--paper)] p-3 transition-colors hover:border-[var(--ink)]"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-xs text-neutral-500">{data.id}</span>
        {glyph && (
          <span className={`text-sm font-bold ${glyph.className}`} title="Latest call win condition">
            {glyph.glyph}
          </span>
        )}
      </div>
      <div className="mt-1 text-sm font-medium capitalize">{intentLabel(data.intent)}</div>
      <div className="mt-1 text-xs text-neutral-600">
        Counterparty: <span className="capitalize">{counterpartyLabel(data.currentCounterpartyType)}</span>
      </div>
    </Link>
  );
}
