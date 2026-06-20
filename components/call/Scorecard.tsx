import type { Scorecard as ScorecardType } from "@/lib/types";

// Objective scorecard (spec §9.2) + LLM-judge panel (spec §9.3).
// Renders boolean checks as green ✓ / red ✗ rows, then the Helga score + notes.

const CHECK_ROWS: { key: keyof ScorecardType; label: string }[] = [
  { key: "disclosedAiFirst", label: "Disclosed AI first" },
  { key: "hasDiagnosis", label: "Has diagnosis" },
  { key: "hasNextStep", label: "Has next step" },
  { key: "maloReadbackCorrect", label: "MaLo read back correctly" },
  { key: "winCondition", label: "Win condition (diagnosis + next step)" },
];

function CheckRow({ label, pass }: { label: string; pass: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-neutral-200 py-2 last:border-b-0">
      <span className="text-sm text-ink">{label}</span>
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${
          pass
            ? "bg-emerald-600 text-white"
            : "bg-red-600 text-white"
        }`}
        aria-label={pass ? "pass" : "fail"}
      >
        {pass ? "✓" : "✗"}
      </span>
    </div>
  );
}

export function Scorecard({ scorecard }: { scorecard: ScorecardType | null }) {
  if (!scorecard) {
    return (
      <div className="border border-dashed border-neutral-300 bg-paper p-4 text-sm text-neutral-500">
        Not scored yet — the call hasn’t completed (no transcript ingested).
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="border border-ink bg-paper p-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-neutral-600">
          Objective scorecard
        </h3>
        <div>
          {CHECK_ROWS.map((row) => (
            <CheckRow
              key={row.key}
              label={row.label}
              pass={Boolean(scorecard[row.key])}
            />
          ))}
        </div>
      </div>

      <div className="border border-ink bg-paper p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-neutral-600">
          LLM judge
        </h3>
        <div className="flex items-baseline gap-2">
          <span className="text-5xl font-bold leading-none text-ink">
            {scorecard.helgaScore ?? "—"}
          </span>
          <span className="text-sm text-neutral-500">/ 10 Helga score</span>
        </div>
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-neutral-700">
          {scorecard.judgeNotes ?? "No judge notes yet."}
        </p>
      </div>
    </div>
  );
}
