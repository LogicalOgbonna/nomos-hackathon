"use client";
import { useCallback, useEffect, useState } from "react";
import { NeedsHumanCard } from "@/components/dashboard/NeedsHumanCard";
import { LiveNowCard } from "@/components/dashboard/LiveNowCard";
import { KpiStrip } from "@/components/dashboard/KpiStrip";
import { RecentCalls } from "@/components/dashboard/RecentCalls";
import { RemindersChip } from "@/components/dashboard/RemindersChip";

export function DashboardClient({ initial }: { initial: any }) {
  const [data, setData] = useState(initial);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/dashboard", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    async function tick() {
      if (document.hidden) return;
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok && active) setData(await res.json());
    }
    const t = setInterval(tick, 4000);
    return () => { active = false; clearInterval(t); };
  }, []);

  if (!data) return <div className="text-sm text-ink/50">No data — seed the database.</div>;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <NeedsHumanCard items={data.needsHuman} />
        <LiveNowCard items={data.live} />
      </div>
      <RemindersChip reminders={data.reminders ?? []} onRefresh={refresh} />
      <KpiStrip kpis={data.kpis} />
      <RecentCalls calls={data.recentCalls} />
    </div>
  );
}
