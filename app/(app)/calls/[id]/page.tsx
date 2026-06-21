import { headers } from "next/headers";
import type { Scorecard as ScorecardType, TranscriptTurn } from "@/lib/types";
import { TranscriptColumns } from "@/components/call/TranscriptColumns";
import { Scorecard } from "@/components/call/Scorecard";
import { AudioPlayer } from "@/components/call/AudioPlayer";

export const dynamic = "force-dynamic";

// Shape returned by GET /api/calls/[id]. API is not built yet; mirror it locally.
interface CallReview {
  id: string;
  status: string;
  transcriptDe: TranscriptTurn[];
  transcriptEn: TranscriptTurn[];
  scorecard: ScorecardType;
  recordingUrl: string | null;
  note: string | null;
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
      <header className="mb-8 flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-4">
        <h1 className="text-xl font-bold text-ink">Call Review</h1>
        <div className="flex items-center gap-3 text-sm text-ink-faint">
          <span className="font-mono">{call.id}</span>
          <span className="rounded-full border border-line2 px-2 py-0.5 text-xs font-medium uppercase tracking-wide">
            {call.status}
          </span>
        </div>
      </header>

      {call.note ? (
        <p className="mb-8 border-l-2 border-voltage bg-panel px-3 py-2 text-sm text-ink-dim">
          {call.note}
        </p>
      ) : null}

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
            <AudioPlayer recordingUrl={call.recordingUrl} />
          </section>
        </aside>
      </div>
      </div>
    </main>
  );
}
