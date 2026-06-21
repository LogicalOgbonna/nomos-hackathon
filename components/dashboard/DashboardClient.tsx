"use client";
import { useEffect, useState } from "react";
import { useQueryState, parseAsStringEnum } from "nuqs";
import { QueuesRail, type QueueKey } from "@/components/dashboard/QueuesRail";
import { NeedsHumanList, type NeedsHumanItem } from "@/components/dashboard/NeedsHumanList";
import { CaseDetailPane } from "@/components/dashboard/CaseDetailPane";

type DashboardData = {
  cases: NeedsHumanItem[];
  needsHuman: NeedsHumanItem[];
  queues: { needs_human: number; calling: number; waiting: number; closed: number; all: number };
  counterparties: Record<string, number>;
  kpis: { resolutionRate: number; avgHelga: number | null; readbackAccuracy: number | null };
};

const QUEUE_META: Record<QueueKey, { title: string; dot: string; empty: string }> = {
  needs_human: { title: "Needs human", dot: "bg-amber", empty: "All clear — nothing waiting." },
  calling: { title: "Calling", dot: "bg-voltage", empty: "No active calls." },
  waiting: { title: "Waiting", dot: "bg-blue", empty: "Nothing waiting on a callback." },
  closed: { title: "Closed", dot: "bg-green", empty: "No closed cases yet." },
  all: { title: "All cases", dot: "bg-ink-faint", empty: "No cases — seed the database." },
};

function filterByQueue(cases: NeedsHumanItem[], queue: QueueKey): NeedsHumanItem[] {
  if (queue === "all") return cases;
  return cases.filter((c) => c.status === queue);
}

export function DashboardClient({ initial }: { initial: DashboardData | null }) {
  const [data, setData] = useState<DashboardData | null>(initial);
  const [queue, setQueue] = useQueryState<QueueKey>(
    "queue",
    parseAsStringEnum<QueueKey>(["needs_human", "calling", "waiting", "closed", "all"]).withDefault(
      "needs_human",
    ),
  );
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

  const allCases = data.cases ?? data.needsHuman;
  const items = filterByQueue(allCases, queue);
  const meta = QUEUE_META[queue];

  const validSelection =
    selectedId && items.some((c) => c.id === selectedId)
      ? selectedId
      : items[0]?.id ?? null;

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[212px_1fr_460px]">
      <QueuesRail
        queues={data.queues}
        counterparties={data.counterparties}
        kpis={data.kpis}
        active={queue}
        onSelect={(q) => {
          setQueue(q);
          setSelectedId(filterByQueue(allCases, q)[0]?.id ?? null);
        }}
      />
      <NeedsHumanList
        title={meta.title}
        dot={meta.dot}
        emptyText={meta.empty}
        items={items}
        selectedId={validSelection}
        onSelect={setSelectedId}
      />
      <CaseDetailPane caseId={validSelection} />
    </div>
  );
}
