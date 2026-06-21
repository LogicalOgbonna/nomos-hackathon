import { headers } from "next/headers";
import { RecentCallsList } from "@/components/calls/RecentCallsList";

export const dynamic = "force-dynamic";

async function fetchInitial() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = host ? `${proto}://${host}` : "";
  const res = await fetch(`${base}/api/dashboard`, { cache: "no-store" });
  return res.ok ? res.json() : { recentCalls: [] };
}

export default async function CallsIndexPage() {
  const data = await fetchInitial();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-7 py-6">
      <div className="max-w-[760px]">
        <div className="mb-1 flex items-baseline gap-2.5">
          <h1 className="font-display text-lg font-semibold tracking-tight text-ink">Recent calls</h1>
          <span className="font-mono text-[11px] text-ink-faint">last 24h · scored D·R·Dx·N</span>
        </div>
        <p className="mb-5 text-[13px] text-ink-dim">
          Disclosure · Readback · Diagnosis · Next-step — each call graded against the four clearing
          checks.
        </p>
        <RecentCallsList initial={data.recentCalls ?? []} />
      </div>
    </div>
  );
}
