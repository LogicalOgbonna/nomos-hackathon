import Link from "next/link";
import { Chip } from "@/components/ui/Chip";

function chip(ok: boolean | undefined, label: string) {
  return <Chip tone={ok ? "voltage" : "escalate"}>{ok ? "✓" : "✗"} {label}</Chip>;
}

export function RecentCalls({ calls }: { calls: any[] }) {
  return (
    <div className="rounded-card border border-hairline bg-white">
      <div className="border-b border-hairline px-4 py-2.5 text-xs uppercase tracking-wider text-ink/50">Recent calls</div>
      {calls.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-ink/40">No calls yet.</div>
      ) : (
        <ul>
          {calls.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 border-b border-hairline px-4 py-3 last:border-0">
              <span className="font-mono text-xs text-ink/60">{c.caseId}</span>
              <span className="text-xs text-ink/40">· {c.counterparty}</span>
              {c.scorecard ? (
                <span className="flex flex-wrap gap-1.5">
                  {chip(c.scorecard.disclosedAiFirst, "disclosure")}
                  {chip(c.scorecard.maloReadbackCorrect, "readback")}
                  {chip(c.scorecard.hasDiagnosis, "diagnosis")}
                  {chip(c.scorecard.hasNextStep, "next-step")}
                </span>
              ) : <span className="text-xs text-ink/40">unscored</span>}
              <Link href={`/calls/${c.id}`} className="ml-auto text-xs text-ink/60 hover:underline">Call Review →</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
