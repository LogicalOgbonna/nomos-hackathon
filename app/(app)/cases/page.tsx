import { headers } from "next/headers";
import { CasesBoardClient } from "@/components/cases/CasesBoardClient";
import type { BoardCase } from "@/components/cases/CaseLaneCard";

export const dynamic = "force-dynamic";

async function fetchCases(): Promise<BoardCase[]> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = host ? `${proto}://${host}` : "";
  try {
    const res = await fetch(`${base}/api/cases`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as BoardCase[]) : [];
  } catch {
    return [];
  }
}

export default async function CasesBoardPage() {
  const cases = await fetchCases();
  if (cases.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="rounded-card border border-dashed border-line2 p-10 text-center">
          <p className="text-sm font-medium text-ink">No cases to show.</p>
          <p className="mt-1 text-xs text-ink-faint">Seed the database or check the API.</p>
        </div>
      </div>
    );
  }
  return <CasesBoardClient cases={cases} />;
}
