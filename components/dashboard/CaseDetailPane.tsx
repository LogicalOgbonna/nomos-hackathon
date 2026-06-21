"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { IconBolt } from "@/components/ui/icons";
import { pipsFromScorecard, callOutcome } from "@/lib/ui/derive";
import type { Scorecard } from "@/lib/types";

type DetailCall = { id: string; status: string; scorecard: Scorecard | null };
type DetailAction = { seq: number; type: string; description: string; result: string };
type FullCase = {
  id: string;
  title: string;
  description: string | null;
  intent: string;
  status: string;
  currentCounterpartyType: string | null;
  calls: DetailCall[];
  actions: DetailAction[];
};

const Label = ({ children }: { children: React.ReactNode }) => (
  <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">{children}</div>
);

export function CaseDetailPane({ caseId }: { caseId: string | null }) {
  const [data, setData] = useState<FullCase | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!caseId) {
      setData(null);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`/api/cases/${caseId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [caseId]);

  if (!caseId) {
    return (
      <div className="flex items-center justify-center p-10 text-sm text-ink-faint">
        Select a case to see details.
      </div>
    );
  }
  if (loading && !data) {
    return <div className="p-5 text-sm text-ink-faint">Loading…</div>;
  }
  if (!data) {
    return <div className="p-5 text-sm text-ink-faint">Could not load case.</div>;
  }

  const hasCalls = data.calls.length > 0;

  return (
    <div className="flex min-h-0 flex-col">
      <div className="shrink-0 border-b border-hairline px-5 pb-4 pt-[18px]">
        <div className="mb-2 flex items-center gap-2">
          <span className="whitespace-nowrap font-mono text-[10px] text-ink-faint">{data.id}</span>
          <span className="rounded border border-amber/40 px-1.5 py-px font-mono text-[10px] capitalize text-amber">
            {data.intent.replace(/_/g, " ")}
          </span>
          <span className="font-mono text-[10px] capitalize text-ink-faint">
            {data.status.replace(/_/g, " ")}
          </span>
        </div>
        <div className="mb-2.5 text-[17px] font-semibold tracking-tight text-ink">{data.title}</div>
        <Link
          href={`/cases/${data.id}`}
          className="mb-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-voltage"
        >
          Open full case ↗
        </Link>
        <div className="flex gap-2">
          <button className="flex-1 cursor-default rounded-md bg-amber px-3 py-2.5 text-[12.5px] font-semibold text-black">
            Take over
          </button>
          <button className="cursor-default rounded-md border border-line2 px-3.5 py-2.5 text-[12.5px] font-medium text-ink">
            Reminder
          </button>
          <button className="cursor-default rounded-md border border-line2 px-3.5 py-2.5 text-[12.5px] font-medium text-ink">
            Resolve
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        <div className="mb-[18px] flex items-center gap-3 rounded-lg border border-hairline bg-panel px-3.5 py-3">
          <div className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-line2 text-ink-dim">
            <IconBolt />
          </div>
          <div className="flex-1">
            <div className="text-[13px] font-medium text-ink">
              {(data.currentCounterpartyType ?? "unassigned").replace(/_/g, " ")}
            </div>
            <div className="font-mono text-[11px] text-ink-faint">Counterparty</div>
          </div>
        </div>

        {data.description && (
          <div className="mb-[18px]">
            <div className="mb-2">
              <Label>Case description</Label>
            </div>
            <p className="rounded-lg border border-hairline bg-panel p-3.5 text-[13px] leading-relaxed text-ink-dim">
              {data.description}
            </p>
          </div>
        )}

        <div className="mb-3">
          <Label>Action timeline</Label>
        </div>
        {data.actions.length === 0 ? (
          <div className="mb-5 rounded-lg border border-dashed border-line2 p-3.5 text-center text-xs text-ink-faint">
            No actions yet.
          </div>
        ) : (
          <div className="relative mb-5 pl-[22px]">
            <div className="absolute bottom-1 left-1.5 top-1 w-px bg-line2" />
            {[...data.actions]
              .sort((a, b) => a.seq - b.seq)
              .map((t) => (
                <div key={t.seq} className="relative mb-3.5">
                  <div
                    className={`absolute -left-[22px] top-px h-[13px] w-[13px] rounded-full border-2 bg-paper ${
                      t.result === "failed" ? "border-escalate" : "border-green"
                    }`}
                  />
                  <div className="text-[12.5px] text-ink">{String(t.type).replace(/_/g, " ")}</div>
                  <div className="text-[11.5px] text-ink-faint">{t.description}</div>
                </div>
              ))}
          </div>
        )}

        <div className="mb-3">
          <Label>Calls</Label>
        </div>
        {hasCalls ? (
          <div className="rounded-lg border border-hairline bg-panel px-3.5 py-1.5">
            {data.calls.map((call) => {
              const pips = pipsFromScorecard(call.scorecard);
              return (
                <Link
                  key={call.id}
                  href={`/calls/${call.id}`}
                  className="flex items-center gap-2 border-b border-hairline py-2.5 last:border-b-0"
                >
                  <span className="flex-1 font-mono text-[11px] text-ink-dim">{call.id}</span>
                  <span className="font-mono text-[10px] text-ink-faint">{callOutcome(call.scorecard)}</span>
                  {pips && (
                    <div className="flex gap-[3px]">
                      {pips.map((p) => (
                        <span
                          key={p.letter}
                          className={`flex h-[18px] w-[18px] items-center justify-center rounded font-mono text-[9px] ${
                            p.ok ? "bg-green/20 text-green" : "border border-escalate/45 text-escalate"
                          }`}
                        >
                          {p.letter}
                        </span>
                      ))}
                    </div>
                  )}
                  <span className="text-[13px] text-ink-faint">→</span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-line2 p-3.5 text-center text-xs text-ink-faint">
            No calls placed yet
          </div>
        )}
      </div>
    </div>
  );
}
