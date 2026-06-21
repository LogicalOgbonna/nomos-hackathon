import { headers } from "next/headers";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { LivePulse } from "@/components/ui/LivePulse";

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
      <header className="sticky top-0 z-30 -mx-6 -mt-6 mb-6 border-b border-hairline bg-paper/80 px-6 py-4 backdrop-blur-md supports-[backdrop-filter]:bg-paper/70">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="h-5 w-1 rounded-full bg-voltage" aria-hidden />
              <h1 className="font-display text-2xl font-semibold leading-none tracking-tight">
                Dashboard
              </h1>
            </div>
            <p className="mt-1.5 pl-[14px] text-sm text-ink/50">
              Live pulse of the autonomous fleet.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-voltage/40 bg-voltage/5 px-3 py-1 text-xs font-medium text-ink/70">
            <LivePulse />
            <span className="hidden sm:inline">Live · updates every 4s</span>
            <span className="sm:hidden">Live</span>
          </span>
        </div>
      </header>
      <DashboardClient initial={initial} />
    </div>
  );
}
