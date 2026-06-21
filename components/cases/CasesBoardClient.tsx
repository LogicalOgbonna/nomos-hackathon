"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryState, parseAsString } from "nuqs";
import { CASE_STATES, type CaseState } from "@/lib/types";
import { CaseLaneCard, type BoardCase } from "@/components/cases/CaseLaneCard";
import { laneFor } from "@/lib/ui/derive";

const LANE_META: Record<CaseState, { name: string; dot: string; note: string }> = {
  open: { name: "Open", dot: "bg-ink-faint", note: "empty" },
  calling: { name: "Calling", dot: "bg-voltage", note: "empty" },
  processing: { name: "Processing", dot: "bg-ink-faint", note: "empty" },
  waiting: { name: "Waiting", dot: "bg-blue", note: "empty" },
  needs_human: { name: "Needs human", dot: "bg-amber", note: "routed inline from calling" },
  closed: { name: "Closed", dot: "bg-green", note: "empty" },
};

export function CasesBoardClient({ cases: initialCases }: { cases: BoardCase[] }) {
  const [cases, setCases] = useState<BoardCase[]>(initialCases);

  // Live-poll the board so lanes stay in sync with agent-driven and
  // Start-call transitions — matches the dashboard's 4s refresh.
  useEffect(() => {
    let active = true;
    async function tick() {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/cases", { cache: "no-store" });
        if (!res.ok || !active) return;
        const data = (await res.json()) as unknown;
        if (Array.isArray(data)) setCases(data as BoardCase[]);
      } catch {
        /* transient network error — keep last good board */
      }
    }
    const t = setInterval(tick, 4000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  const byLane = new Map<CaseState, BoardCase[]>();
  for (const s of CASE_STATES) byLane.set(s, []);
  for (const c of cases) byLane.get(laneFor(c.status))!.push(c);

  const [selectedId, setSelectedId] = useQueryState(
    "case",
    parseAsString.withDefault(initialCases[0]?.id ?? ""),
  );
  const selected = cases.find((c) => c.id === selectedId) ?? null;

  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [startErr, setStartErr] = useState<string | null>(null);

  async function startCall(caseId: string) {
    setStarting(true);
    setStartErr(null);
    try {
      const res = await fetch(`/api/cases/${caseId}/start`, { method: "POST" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Start failed (${res.status})`);
      }
      // Reflect the calling transition on the board immediately.
      const fresh = await fetch("/api/cases", { cache: "no-store" });
      if (fresh.ok) {
        const data = (await fresh.json()) as unknown;
        if (Array.isArray(data)) setCases(data as BoardCase[]);
      }
      router.refresh();
    } catch (e) {
      setStartErr(e instanceof Error ? e.message : "Start failed");
    } finally {
      setStarting(false);
    }
  }

  const selectedLane = selected ? laneFor(selected.status) : null;
  const canStartCall = selectedLane !== null && selectedLane !== "calling" && selectedLane !== "closed";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 grid-cols-6 gap-px bg-hairline">
        {CASE_STATES.map((state) => {
          const meta = LANE_META[state];
          const items = byLane.get(state)!;
          return (
            <div key={state} className="flex min-h-0 flex-col bg-paper px-3 py-3.5">
              <div className="mb-3 flex shrink-0 items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                <span className="flex-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-dim">
                  {meta.name}
                </span>
                <span className="font-mono text-[11px] text-ink-dim">{items.length}</span>
              </div>
              {items.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line2 px-2 text-center text-[11px] leading-tight text-ink-faint">
                  {meta.note}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5 overflow-y-auto">
                  {items.map((c) => (
                    <CaseLaneCard
                      key={c.id}
                      data={c}
                      selected={c.id === selectedId}
                      onSelect={() => setSelectedId(c.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {selected && (
        <div className="flex shrink-0 items-center gap-6 border-t border-hairline bg-panel px-[22px] py-3.5">
          <div className="w-[300px] shrink-0">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="whitespace-nowrap font-mono text-[10px] text-ink-faint">
                {selected.id}
              </span>
              <span className="rounded border border-amber/40 px-1.5 py-px font-mono text-[10px] capitalize text-amber">
                {selected.intent.replace(/_/g, " ")}
              </span>
              <span className="font-mono text-[10px] capitalize text-ink-faint">
                {selected.status.replace(/_/g, " ")}
              </span>
            </div>
            <div className="text-sm font-semibold leading-tight tracking-tight text-ink">
              {selected.title || selected.intent.replace(/_/g, " ")}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            {selected.description ? (
              <>
                <div className="mb-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
                  Case description
                </div>
                <p className="max-w-[680px] text-[13px] leading-snug text-ink-dim line-clamp-2">
                  {selected.description}
                </p>
              </>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {startErr && (
              <span className="max-w-[180px] truncate text-[11px] text-escalate" title={startErr}>
                {startErr}
              </span>
            )}
            {selected.calls && selected.calls.length > 0 && (
              <Link
                href={`/calls/${selected.calls[selected.calls.length - 1].id}`}
                className="whitespace-nowrap rounded-md border border-line2 px-3.5 py-2 text-[12.5px] font-medium text-ink"
              >
                Open call review
              </Link>
            )}
            {canStartCall && (
              <button
                type="button"
                onClick={() => startCall(selected.id)}
                disabled={starting}
                className="whitespace-nowrap rounded-md bg-voltage px-4 py-2 text-[12.5px] font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {starting ? "Starting…" : "Start call"}
              </button>
            )}
            <Link
              href={`/cases/${selected.id}`}
              className="whitespace-nowrap rounded-md bg-amber px-4 py-2 text-[12.5px] font-semibold text-black"
            >
              Open case ↗
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
