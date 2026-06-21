import { CASE_STATES } from "@/lib/types";
import type { CaseState } from "@/lib/types";
import { CaseCard, type CaseCardData } from "@/components/case/CaseCard";
import { StatusBadge } from "@/components/case/StatusBadge";

export const dynamic = "force-dynamic";

// API isn't built yet. Expected GET /api/cases response = Case[] where each
// case mirrors lib/db/schema.ts (camelCase) and carries a nested calls[] array.
type BoardCase = CaseCardData & { status: string };

async function fetchCases(): Promise<BoardCase[]> {
  const base = process.env.PUBLIC_URL || "";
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

  const byStatus = new Map<CaseState, BoardCase[]>();
  for (const state of CASE_STATES) byStatus.set(state, []);
  for (const c of cases) {
    const bucket = byStatus.get(c.status as CaseState);
    if (bucket) bucket.push(c);
  }

  return (
    <div className="pt-6">
      <h1 className="mb-1 font-display text-2xl font-semibold tracking-tight">Case board</h1>
      <p className="mb-5 text-sm text-ink/50">
        Cases grouped by state. {cases.length} total.
      </p>

      {cases.length === 0 ? (
        <div className="border border-dashed border-neutral-300 p-10 text-center">
          <p className="text-sm font-medium">No cases to show.</p>
          <p className="mt-1 text-xs text-neutral-500">
            Seed the database or check that the API is running.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {CASE_STATES.map((state) => {
            const items = byStatus.get(state) ?? [];
            return (
              <section key={state} className="min-w-0">
                <div className="mb-2 flex items-center justify-between">
                  <StatusBadge status={state} />
                  <span className="text-xs text-neutral-400">{items.length}</span>
                </div>
                <div className="space-y-2">
                  {items.length === 0 ? (
                    <div className="border border-dashed border-neutral-200 p-3 text-center text-xs text-neutral-400">
                      Empty
                    </div>
                  ) : (
                    items.map((c) => <CaseCard key={c.id} data={c} />)
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
