"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { pipsFromScorecard } from "@/lib/ui/derive";
import type { Scorecard } from "@/lib/types";

type RecentCall = {
  id: string;
  caseId: string;
  counterparty: string;
  scorecard: Scorecard | null;
};

function Pips({ scorecard }: { scorecard: Scorecard | null }) {
  const pips = pipsFromScorecard(scorecard);
  if (!pips) return <span className="font-mono text-[11px] text-ink-faint">unscored</span>;
  return (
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
  );
}

export function RecentCallsList({ initial }: { initial: RecentCall[] }) {
  const [calls, setCalls] = useState<RecentCall[]>(initial);

  useEffect(() => {
    let active = true;
    async function tick() {
      if (document.hidden) return;
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok && active) setCalls((await res.json()).recentCalls ?? []);
    }
    const t = setInterval(tick, 4000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  if (calls.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-line2 p-10 text-center text-sm text-ink-faint">
        No calls yet.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[10px] border border-hairline bg-panel">
      {calls.map((rc) => (
        <Link
          key={rc.id}
          href={`/calls/${rc.id}`}
          className="flex items-center gap-[14px] border-b border-hairline px-4 py-[13px] last:border-b-0 hover:bg-raised"
        >
          <span className="w-[88px] truncate font-mono text-xs text-ink">{rc.caseId}</span>
          <span className="w-9 font-mono text-[11px] text-ink-faint">{rc.counterparty}</span>
          <Pips scorecard={rc.scorecard} />
          <div className="flex-1" />
          <span className="text-xs text-ink-dim">Call review →</span>
        </Link>
      ))}
    </div>
  );
}
