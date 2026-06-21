import type { Extraction } from "@/lib/types";

// Outcome band (spec §2): verdict badge + full extraction grid.
// Pure presentational server component — matches the dark call-component patterns.

function VerdictBadge({ winCondition }: { winCondition: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${
        winCondition ? "bg-green text-black" : "bg-escalate text-black"
      }`}
    >
      {winCondition ? "Cleared ✓" : "Escalated ✗"}
    </span>
  );
}

function TextRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-hairline py-2 last:border-b-0">
      <span className="shrink-0 text-xs uppercase tracking-wide text-ink-faint">
        {label}
      </span>
      <span className="text-right text-sm text-ink">
        {value && value.trim() ? value : "—"}
      </span>
    </div>
  );
}

function CheckRow({ label, pass }: { label: string; pass: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-hairline py-2 last:border-b-0">
      <span className="text-xs uppercase tracking-wide text-ink-faint">
        {label}
      </span>
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${
          pass ? "bg-green text-black" : "bg-escalate text-black"
        }`}
        aria-label={pass ? "yes" : "no"}
      >
        {pass ? "✓" : "✗"}
      </span>
    </div>
  );
}

export function OutcomeSummary({
  extraction,
  winCondition,
}: {
  extraction: Extraction | null;
  winCondition: boolean | null;
}) {
  if (!extraction) {
    return (
      <div className="border border-dashed border-line2 bg-panel p-4 text-sm text-ink-faint">
        No outcome extracted yet — the call hasn’t completed.
      </div>
    );
  }

  return (
    <div className="border border-hairline bg-panel p-4">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-ink-faint">
          Outcome
        </h3>
        {winCondition !== null && <VerdictBadge winCondition={winCondition} />}
      </div>

      <div className="grid gap-x-8 gap-y-0 sm:grid-cols-2">
        <div>
          <TextRow label="Diagnosis" value={extraction.diagnosis} />
          <TextRow label="Next step" value={extraction.nextStep} />
          <TextRow label="MaLo confirmed" value={extraction.maloConfirmed} />
          <TextRow label="Reference #" value={extraction.referenceNumber} />
          <TextRow label="Revealed value" value={extraction.revealedValue} />
        </div>
        <div>
          <CheckRow label="Readback correct" pass={extraction.readbackCorrect} />
          <CheckRow
            label="Disclosed AI first"
            pass={extraction.disclosedAiFirst}
          />
          <TextRow label="Handed off to" value={extraction.handsOffTo} />
          <TextRow
            label="Callback in N days"
            value={
              extraction.needsCallback
                ? `${extraction.needsCallback.days} days`
                : null
            }
          />
        </div>
      </div>
    </div>
  );
}
