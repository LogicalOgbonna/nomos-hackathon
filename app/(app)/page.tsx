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
  return <DashboardClient initial={initial} />;
}
