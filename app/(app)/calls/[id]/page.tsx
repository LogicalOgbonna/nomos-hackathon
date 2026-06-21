import Link from "next/link";
import { headers } from "next/headers";
import type { Scorecard as ScorecardType, TranscriptTurn, Extraction } from "@/lib/types";
import { TranscriptColumns } from "@/components/call/TranscriptColumns";
import { Scorecard } from "@/components/call/Scorecard";
import { OutcomeSummary } from "@/components/call/OutcomeSummary";
import { AudioPlayer } from "@/components/call/AudioPlayer";

export const dynamic = "force-dynamic";

// Shape returned by GET /api/calls/[id] (getCall): the call row plus joined
// case / customer / counterparty context.
interface CallReview {
  id: string;
  status: string;
  transcriptDe: TranscriptTurn[];
  transcriptEn: TranscriptTurn[];
  extraction: Extraction | null;
  scorecard: ScorecardType | null;
  recordingUrl: string | null;
  elevenlabsConversationId: string | null;
  note: string | null;
  toNumber: string | null;
  createdAt: string | null;
  endedAt: string | null;
  case: { id: string; title: string; status: string } | null;
  customer: { id: string; name: string } | null;
  counterparty: { type: string; name: string; phone: string } | null;
}

function formatDuration(start: string | null, end: string | null): string {
  if (!start) return "—";
  if (!end) return "in progress";
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "—";
  const totalSec = Math.round(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

async function fetchCall(id: string): Promise<CallReview | null> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const proto = h.get("x-forwarded-proto") ?? "http";
    const base = host ? `${proto}://${host}` : process.env.PUBLIC_URL || "";
    const res = await fetch(`${base}/api/calls/${id}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as CallReview;
  } catch {
    return null;
  }
}

function EmptyState({ id }: { id: string }) {
  return (
    <main className="min-h-0 flex-1 overflow-y-auto mx-auto max-w-3xl px-6 py-16">
      <div className="border border-dashed border-line2 bg-panel px-6 py-12 text-center">
        <h1 className="text-lg font-semibold text-ink">Call not found</h1>
        <p className="mt-2 text-sm text-ink-faint">
          Could not load call <span className="font-mono">{id}</span>. It may not
          exist yet, or the review is still being generated.
        </p>
      </div>
    </main>
  );
}

export default async function CallReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const call = await fetchCall(id);

  if (!call) {
    return <EmptyState id={id} />;
  }

  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-5 border-b border-hairline pb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-xl font-bold text-ink">Call Review</h1>
          <div className="flex items-center gap-3 text-sm text-ink-faint">
            <span className="font-mono">{call.id}</span>
            <span className="rounded-full border border-line2 px-2 py-0.5 text-xs font-medium uppercase tracking-wide">
              {call.status}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
          {call.case ? (
            <Link
              href={`/cases/${call.case.id}`}
              className="inline-flex items-center gap-1.5 font-medium text-voltage"
            >
              ← {call.case.title}
            </Link>
          ) : null}
          {call.customer ? (
            <Link
              href={`/customers/${call.customer.id}`}
              className="inline-flex items-center gap-1.5 font-medium text-voltage"
            >
              <span className="text-ink-faint">Customer:</span> {call.customer.name} ↗
            </Link>
          ) : null}
          {call.counterparty ? (
            <span className="text-ink-dim">
              <span className="text-ink-faint">Called:</span> {call.counterparty.name}{" "}
              <span className="capitalize text-ink-faint">
                ({call.counterparty.type.replace(/_/g, " ")})
              </span>
            </span>
          ) : null}
          {call.toNumber ? (
            <span className="font-mono text-ink-dim">{call.toNumber}</span>
          ) : null}
          {call.createdAt ? (
            <span className="text-ink-faint">{new Date(call.createdAt).toLocaleString()}</span>
          ) : null}
          <span className="text-ink-faint">
            Duration: <span className="text-ink-dim">{formatDuration(call.createdAt, call.endedAt)}</span>
          </span>
        </div>
      </header>

      {call.note ? (
        <p className="mb-6 border-l-2 border-voltage bg-panel px-3 py-2 text-sm text-ink-dim">
          {call.note}
        </p>
      ) : null}

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-ink-faint">
          Outcome
        </h2>
        <OutcomeSummary
          extraction={call.extraction}
          winCondition={call.scorecard?.winCondition ?? null}
        />
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-ink-faint">
            Transcript
          </h2>
          <TranscriptColumns
            transcriptDe={call.transcriptDe ?? []}
            transcriptEn={call.transcriptEn ?? []}
          />
        </section>

        <aside className="space-y-8">
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-ink-faint">
              Evaluation
            </h2>
            <Scorecard scorecard={call.scorecard} />
          </section>

          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-ink-faint">
              Recording
            </h2>
            <AudioPlayer
              src={
                call.recordingUrl || call.elevenlabsConversationId
                  ? `/api/calls/${call.id}/recording`
                  : null
              }
            />
          </section>
        </aside>
      </div>
      </div>
    </main>
  );
}
