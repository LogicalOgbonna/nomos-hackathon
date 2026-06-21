import { headers } from "next/headers";
import { SettingsClient } from "@/components/settings/SettingsClient";

export const dynamic = "force-dynamic";

async function fetchEntities() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = host ? `${proto}://${host}` : "";
  const res = await fetch(`${base}/api/admin/entities`, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

export default async function SettingsPage() {
  const data = await fetchEntities();
  return (
    <div className="mx-auto w-full max-w-5xl pt-6">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-ink/50">Suppliers, DSOs, meter operators &amp; users.</p>
      </header>
      {data ? <SettingsClient data={data} /> : (
        <div className="rounded-card border border-hairline bg-white p-10 text-center text-sm text-ink/50">
          Could not load entities. Seed the database and reload.
        </div>
      )}
    </div>
  );
}
