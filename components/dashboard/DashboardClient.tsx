"use client";
import { useEffect, useState } from "react";
import { QueuesRail } from "@/components/dashboard/QueuesRail";
import { NeedsHumanList, type NeedsHumanItem } from "@/components/dashboard/NeedsHumanList";
import { CaseDetailPane } from "@/components/dashboard/CaseDetailPane";

type DashboardData = {
  needsHuman: NeedsHumanItem[];
  queues: { needs_human: number; calling: number; waiting: number; closed: number; all: number };
  counterparties: Record<string, number>;
  kpis: { resolutionRate: number; avgHelga: number | null; readbackAccuracy: number | null };
};

export function DashboardClient({ initial }: { initial: DashboardData | null }) {
  const [data, setData] = useState<DashboardData | null>(initial);
  const [selectedId, setSelectedId] = useState<string | null>(
    initial?.needsHuman[0]?.id ?? null,
  );

  useEffect(() => {
    let active = true;
    async function tick() {
      if (document.hidden) return;
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok && active) setData(await res.json());
    }
    const t = setInterval(tick, 4000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  if (!data) {
    return <div className="p-6 text-sm text-ink-dim">No data — seed the database.</div>;
  }

  const validSelection =
    selectedId && data.needsHuman.some((c) => c.id === selectedId)
      ? selectedId
      : data.needsHuman[0]?.id ?? null;

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[212px_1fr_460px]">
      <QueuesRail queues={data.queues} counterparties={data.counterparties} kpis={data.kpis} />
      <NeedsHumanList items={data.needsHuman} selectedId={validSelection} onSelect={setSelectedId} />
      <CaseDetailPane caseId={validSelection} />
    </div>
  );
}
