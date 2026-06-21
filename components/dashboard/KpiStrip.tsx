import { StatCard } from "@/components/ui/StatCard";
import type { Kpis } from "@/lib/dashboard/kpis";

export function KpiStrip({ kpis }: { kpis: Kpis }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <StatCard label="Resolution" value={`${kpis.resolutionRate}%`} />
      <StatCard label="Avg Helga" value={kpis.avgHelga == null ? "—" : `${kpis.avgHelga}/10`} />
      <StatCard label="Readback acc" value={kpis.readbackAccuracy == null ? "—" : `${kpis.readbackAccuracy}%`} highlight />
      <StatCard label="Calls today" value={String(kpis.callsToday)} />
      <StatCard label="Open cases" value={String(kpis.openCount)} />
    </div>
  );
}
