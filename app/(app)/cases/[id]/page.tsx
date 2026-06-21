import Link from "next/link";
import type { Intent, Scorecard } from "@/lib/types";
import { StatusBadge } from "@/components/case/StatusBadge";
import { ActionTimeline, type ActionItem } from "@/components/case/ActionTimeline";
import { StartCaseButton } from "./StartCaseButton";

export const dynamic = "force-dynamic";

// API isn't built yet. Expected GET /api/cases/[id] response = a case row
// (camelCase, mirroring lib/db/schema.ts) with nested arrays.
interface DetailCall {
  id: string;
  status: string;
  counterpartyType?: string | null;
  scorecard?: Scorecard | null;
}

interface DetailReminder {
  id: string;
  dueAt: string;
  reason: string;
  status: string;
}

interface CaseDetail {
  id: string;
  title?: string;
  intent: Intent | string;
  status: string;
  currentCounterpartyType: string | null;
  finalReport: string | null;
  calls: DetailCall[];
  actions: ActionItem[];
  reminders: DetailReminder[];
}

async function fetchCase(id: string): Promise<CaseDetail | null> {
  const base = process.env.PUBLIC_URL || "";
  try {
    const res = await fetch(`${base}/api/cases/${id}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as CaseDetail;
  } catch {
    return null;
  }
}

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await fetchCase(id);

  if (!data) {
    return (
      <div>
        <Link href="/cases" className="text-xs text-neutral-500 hover:underline">
          ← Back to board
        </Link>
        <div className="mt-6 border border-dashed border-neutral-300 p-10 text-center">
          <p className="text-sm font-medium">Case not found.</p>
          <p className="mt-1 text-xs text-neutral-500">
            It may not exist yet, or the API is unavailable.
          </p>
        </div>
      </div>
    );
  }

  const counterparty = data.currentCounterpartyType
    ? data.currentCounterpartyType.replace(/_/g, " ")
    : "—";

  return (
    <div className="max-w-3xl pt-6">
      <Link href="/cases" className="text-xs text-neutral-500 hover:underline">
        ← Back to board
      </Link>

      <header className="mt-3 border-b border-neutral-300 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="font-mono text-xs text-neutral-500">{data.id}</div>
            <h1 className="mt-1 text-lg font-semibold">
              {data.title || (
                <span className="capitalize">{String(data.intent).replace(/_/g, " ")}</span>
              )}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-neutral-600">
              <span className="capitalize">
                Intent: {String(data.intent).replace(/_/g, " ")}
              </span>
              <span className="capitalize">Counterparty: {counterparty}</span>
              <StatusBadge status={data.status} />
            </div>
          </div>
          <StartCaseButton caseId={data.id} />
        </div>
      </header>

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Action timeline
        </h2>
        <ActionTimeline actions={data.actions ?? []} />
      </section>

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Calls
        </h2>
        {!data.calls || data.calls.length === 0 ? (
          <p className="text-sm text-neutral-500">No calls yet.</p>
        ) : (
          <ul className="border border-neutral-300">
            {data.calls.map((call) => (
              <li
                key={call.id}
                className="border-b border-neutral-200 last:border-b-0"
              >
                <Link
                  href={`/calls/${call.id}`}
                  className="flex items-center justify-between gap-3 p-3 hover:bg-neutral-100"
                >
                  <span className="font-mono text-xs text-neutral-500">{call.id}</span>
                  <span className="flex items-center gap-3 text-xs">
                    <span className="capitalize text-neutral-600">{call.status}</span>
                    {call.scorecard?.winCondition !== undefined &&
                      call.scorecard?.winCondition !== null && (
                        <span
                          className={
                            call.scorecard.winCondition
                              ? "font-bold text-emerald-600"
                              : "font-bold text-red-600"
                          }
                        >
                          {call.scorecard.winCondition ? "✓" : "✗"}
                        </span>
                      )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Reminders
        </h2>
        {!data.reminders || data.reminders.length === 0 ? (
          <p className="text-sm text-neutral-500">No reminders.</p>
        ) : (
          <ul className="border border-neutral-300">
            {data.reminders.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 border-b border-neutral-200 p-3 text-sm last:border-b-0"
              >
                <span>{r.reason}</span>
                <span className="flex items-center gap-3 text-xs text-neutral-500">
                  <span>{new Date(r.dueAt).toLocaleString()}</span>
                  <span className="capitalize">{r.status}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Final report
        </h2>
        {data.finalReport ? (
          <p className="whitespace-pre-wrap border border-neutral-300 p-3 text-sm leading-relaxed">
            {data.finalReport}
          </p>
        ) : (
          <p className="text-sm text-neutral-500">Not written yet.</p>
        )}
      </section>
    </div>
  );
}
