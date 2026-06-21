import Link from "next/link";
import { headers } from "next/headers";
import type { CaseSummary, Intent, Scorecard } from "@/lib/types";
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
  description?: string | null;
  intent: Intent | string;
  status: string;
  currentCounterpartyType: string | null;
  customer?: { id: string; name: string } | null;
  finalReport: string | null;
  summary?: CaseSummary | null;
  summaryNarrative?: string | null;
  calls: DetailCall[];
  actions: ActionItem[];
  reminders: DetailReminder[];
}

async function fetchCase(id: string): Promise<CaseDetail | null> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = host ? `${proto}://${host}` : process.env.PUBLIC_URL || "";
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
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
        <Link href="/cases" className="text-xs text-ink-faint hover:text-ink-dim">
          ← Back to board
        </Link>
        <div className="mt-6 border border-dashed border-line2 p-10 text-center">
          <p className="text-sm font-medium">Case not found.</p>
          <p className="mt-1 text-xs text-ink-faint">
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
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
      <div className="max-w-3xl">
      <Link href="/cases" className="text-xs text-ink-faint hover:text-ink-dim">
        ← Back to board
      </Link>

      <header className="mt-3 border-b border-hairline pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="font-mono text-xs text-ink-faint">{data.id}</div>
            <h1 className="mt-1 text-lg font-semibold">
              {data.title || (
                <span className="capitalize">{String(data.intent).replace(/_/g, " ")}</span>
              )}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-dim">
              {data.customer && (
                <span>
                  Customer:{" "}
                  <Link
                    href={`/customers/${data.customer.id}`}
                    className="text-ink underline-offset-2 hover:underline"
                  >
                    {data.customer.name}
                  </Link>
                </span>
              )}
              <span className="capitalize">
                Intent: {String(data.intent).replace(/_/g, " ")}
              </span>
              <span className="capitalize">Counterparty: {counterparty}</span>
              <StatusBadge status={data.status} />
            </div>
          </div>
          <StartCaseButton caseId={data.id} status={data.status} />
        </div>
      </header>

      {(data.summaryNarrative || data.summary) && (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-faint">
            Summary
          </h2>
          <div className="rounded-card border border-voltage/30 bg-voltage/[0.06] p-4">
            {data.summaryNarrative && (
              <p className="text-sm leading-relaxed text-ink">{data.summaryNarrative}</p>
            )}
            {data.summary &&
              (data.summary.factsLearned.length > 0 || data.summary.openQuestions.length > 0) && (
                <div className="mt-3 flex flex-col gap-2">
                  {data.summary.factsLearned.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {data.summary.factsLearned.map((f) => (
                        <span
                          key={f}
                          className="rounded border border-green/35 bg-green/10 px-1.5 py-0.5 font-mono text-[11px] text-green"
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  )}
                  {data.summary.openQuestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {data.summary.openQuestions.map((q) => (
                        <span
                          key={q}
                          className="rounded border border-amber/40 bg-amber/10 px-1.5 py-0.5 font-mono text-[11px] text-amber"
                        >
                          {q}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
          </div>
        </section>
      )}

      {data.description && (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-faint">
            Case description
          </h2>
          <p className="rounded-card border border-hairline bg-panel p-4 text-sm leading-relaxed text-ink-dim">
            {data.description}
          </p>
        </section>
      )}

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-faint">
          Action timeline
        </h2>
        <ActionTimeline actions={data.actions ?? []} />
      </section>

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-faint">
          Calls
        </h2>
        {!data.calls || data.calls.length === 0 ? (
          <p className="text-sm text-ink-faint">No calls yet.</p>
        ) : (
          <ul className="border border-hairline">
            {data.calls.map((call) => (
              <li
                key={call.id}
                className="border-b border-hairline last:border-b-0"
              >
                <Link
                  href={`/calls/${call.id}`}
                  className="flex items-center justify-between gap-3 p-3 hover:bg-raised"
                >
                  <span className="font-mono text-xs text-ink-faint">{call.id}</span>
                  <span className="flex items-center gap-3 text-xs">
                    <span className="capitalize text-ink-dim">{call.status}</span>
                    {call.scorecard?.winCondition !== undefined &&
                      call.scorecard?.winCondition !== null && (
                        <span
                          className={
                            call.scorecard.winCondition
                              ? "font-bold text-voltage"
                              : "font-bold text-escalate"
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
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-faint">
          Reminders
        </h2>
        {!data.reminders || data.reminders.length === 0 ? (
          <p className="text-sm text-ink-faint">No reminders.</p>
        ) : (
          <ul className="border border-hairline">
            {data.reminders.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 border-b border-hairline p-3 text-sm last:border-b-0"
              >
                <span>{r.reason}</span>
                <span className="flex items-center gap-3 text-xs text-ink-faint">
                  <span>{new Date(r.dueAt).toLocaleString()}</span>
                  <span className="capitalize">{r.status}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-faint">
          Final report
        </h2>
        {data.finalReport ? (
          <p className="whitespace-pre-wrap border border-hairline p-3 text-sm leading-relaxed">
            {data.finalReport}
          </p>
        ) : (
          <p className="text-sm text-ink-faint">Not written yet.</p>
        )}
      </section>
      </div>
    </div>
  );
}
