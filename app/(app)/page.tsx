import { headers } from "next/headers";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export const dynamic = "force-dynamic";

async function fetchInitial() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = host ? `${proto}://${host}` : "";
  const res = await fetch(`${base}/api/dashboard`, { cache: "no-store" });
  return res.ok ? res.json() : null;
}

export default async function DashboardPage() {
  const initial = await fetchInitial();
  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-ink/50">Live pulse of the autonomous fleet.</p>
      </header>
      <DashboardClient initial={initial} />
    </div>
  );
}
