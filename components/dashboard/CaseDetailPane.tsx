"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { IconBolt } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { pipsFromScorecard, callOutcome } from "@/lib/ui/derive";
import type { CaseSummary, Scorecard } from "@/lib/types";

type DetailCall = { id: string; status: string; scorecard: Scorecard | null };
type DetailAction = { seq: number; type: string; description: string; result: string };
type DetailReminder = { id: string; dueAt: string; reason: string; status: string };
type FullCase = {
  id: string;
  title: string;
  description: string | null;
  intent: string;
  status: string;
  currentCounterpartyType: string | null;
  summary: CaseSummary | null;
  summaryNarrative: string | null;
  customer: { id: string; name: string } | null;
  calls: DetailCall[];
  actions: DetailAction[];
  reminders: DetailReminder[];
};

const Label = ({ children }: { children: React.ReactNode }) => (
  <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">{children}</div>
);

export function CaseDetailPane({ caseId }: { caseId: string | null }) {
  const [data, setData] = useState<FullCase | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<null | "call" | "resolve">(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [modal, setModal] = useState<null | "takeover" | "resolve">(null);

  const load = useCallback(async (id: string) => {
    const r = await fetch(`/api/cases/${id}`, { cache: "no-store" });
    const d = r.ok ? await r.json() : null;
    setData(d);
    return d as FullCase | null;
  }, []);

  useEffect(() => {
    if (!caseId) {
      setData(null);
      return;
    }
    let active = true;
    setLoading(true);
    setActionErr(null);
    load(caseId).finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [caseId, load]);

  async function callNow() {
    if (!caseId) return;
    setBusy("call");
    setActionErr(null);
    try {
      const res = await fetch(`/api/cases/${caseId}/start`, { method: "POST" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Start failed (${res.status})`);
      }
      await load(caseId);
    } catch (e) {
      setActionErr(e instanceof Error ? e.message : "Start failed");
    } finally {
      setBusy(null);
    }
  }

  async function resolve() {
    if (!caseId) return;
    setModal(null);
    setBusy("resolve");
    setActionErr(null);
    try {
      const res = await fetch(`/api/cases/${caseId}/resolve`, { method: "POST" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Resolve failed (${res.status})`);
      }
      await load(caseId);
    } catch (e) {
      setActionErr(e instanceof Error ? e.message : "Resolve failed");
    } finally {
      setBusy(null);
    }
  }

  if (!caseId) {
    return (
      <div className="flex items-center justify-center p-10 text-sm text-ink-faint">
        Select a case to see details.
      </div>
    );
  }
  if (loading && !data) {
    return <div className="p-5 text-sm text-ink-faint">Loading…</div>;
  }
  if (!data) {
    return <div className="p-5 text-sm text-ink-faint">Could not load case.</div>;
  }

  const hasCalls = data.calls.length > 0;

  return (
    <div className="flex min-h-0 flex-col">
      <div className="shrink-0 border-b border-hairline px-5 pb-4 pt-[18px]">
        <div className="mb-2 flex items-center gap-2">
          <span className="whitespace-nowrap font-mono text-[10px] text-ink-faint">{data.id}</span>
          <span className="rounded border border-amber/40 px-1.5 py-px font-mono text-[10px] capitalize text-amber">
            {data.intent.replace(/_/g, " ")}
          </span>
          <span className="font-mono text-[10px] capitalize text-ink-faint">
            {data.status.replace(/_/g, " ")}
          </span>
        </div>
        <div className="mb-2.5 text-[17px] font-semibold tracking-tight text-ink">{data.title}</div>
        <div className="mb-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <Link
            href={`/cases/${data.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-voltage"
          >
            Open full case ↗
          </Link>
          {data.customer && (
            <Link
              href={`/customers/${data.customer.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-voltage"
            >
              <span className="text-ink-faint">Customer:</span> {data.customer.name} ↗
            </Link>
          )}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setModal("takeover")}
            className="flex-1 rounded-md bg-amber px-3 py-2.5 text-[12.5px] font-semibold text-black transition-opacity hover:opacity-90"
          >
            Take over
          </button>
          <button
            type="button"
            onClick={callNow}
            disabled={busy !== null || data.status === "calling" || data.status === "closed"}
            className="rounded-md border border-voltage px-3.5 py-2.5 text-[12.5px] font-medium text-voltage transition-colors hover:bg-voltage/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy === "call" ? "Starting…" : "Call now"}
          </button>
          <button
            type="button"
            onClick={() => setModal("resolve")}
            disabled={busy !== null || data.status === "closed"}
            className="rounded-md border border-line2 px-3.5 py-2.5 text-[12.5px] font-medium text-ink transition-colors hover:border-ink-dim disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy === "resolve" ? "Resolving…" : "Resolve"}
          </button>
        </div>
        {actionErr && <div className="mt-2 text-[11.5px] text-escalate">{actionErr}</div>}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {(data.summaryNarrative || data.summary) && (
          <div className="mb-[18px]">
            <div className="mb-2">
              <Label>Summary</Label>
            </div>
            <div className="rounded-lg border border-voltage/30 bg-voltage/[0.06] p-3.5">
              {data.summaryNarrative && (
                <p className="text-[13px] leading-relaxed text-ink">{data.summaryNarrative}</p>
              )}
              {data.summary && (data.summary.factsLearned.length > 0 || data.summary.openQuestions.length > 0) && (
                <div className="mt-3 flex flex-col gap-2">
                  {data.summary.factsLearned.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {data.summary.factsLearned.map((f) => (
                        <span
                          key={f}
                          className="rounded border border-green/35 bg-green/10 px-1.5 py-px font-mono text-[10px] text-green"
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
                          className="rounded border border-amber/40 bg-amber/10 px-1.5 py-px font-mono text-[10px] text-amber"
                        >
                          {q}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mb-[18px] flex items-center gap-3 rounded-lg border border-hairline bg-panel px-3.5 py-3">
          <div className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-line2 text-ink-dim">
            <IconBolt />
          </div>
          <div className="flex-1">
            <div className="text-[13px] font-medium text-ink">
              {(data.currentCounterpartyType ?? "unassigned").replace(/_/g, " ")}
            </div>
            <div className="font-mono text-[11px] text-ink-faint">Counterparty</div>
          </div>
        </div>

        {data.description && (
          <div className="mb-[18px]">
            <div className="mb-2">
              <Label>Case description</Label>
            </div>
            <p className="rounded-lg border border-hairline bg-panel p-3.5 text-[13px] leading-relaxed text-ink-dim">
              {data.description}
            </p>
          </div>
        )}

        <div className="mb-3">
          <Label>Action timeline</Label>
        </div>
        {data.actions.length === 0 ? (
          <div className="mb-5 rounded-lg border border-dashed border-line2 p-3.5 text-center text-xs text-ink-faint">
            No actions yet.
          </div>
        ) : (
          <div className="relative mb-5 pl-[22px]">
            <div className="absolute bottom-1 left-1.5 top-1 w-px bg-line2" />
            {[...data.actions]
              .sort((a, b) => a.seq - b.seq)
              .map((t) => (
                <div key={t.seq} className="relative mb-3.5">
                  <div
                    className={`absolute -left-[22px] top-px h-[13px] w-[13px] rounded-full border-2 bg-paper ${
                      t.result === "failed" ? "border-escalate" : "border-green"
                    }`}
                  />
                  <div className="text-[12.5px] text-ink">{String(t.type).replace(/_/g, " ")}</div>
                  <div className="text-[11.5px] text-ink-faint">{t.description}</div>
                </div>
              ))}
          </div>
        )}

        <div className="mb-3">
          <Label>Reminders</Label>
        </div>
        {data.reminders.length === 0 ? (
          <div className="mb-5 rounded-lg border border-dashed border-line2 p-3.5 text-center text-xs text-ink-faint">
            No reminders.
          </div>
        ) : (
          <div className="mb-5 rounded-lg border border-hairline bg-panel px-3.5 py-1.5">
            {[...data.reminders]
              .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
              .map((r) => (
                <div
                  key={r.id}
                  className="flex items-center gap-3 border-b border-hairline py-2.5 last:border-b-0"
                >
                  <span className="flex-1 text-[12.5px] text-ink">{r.reason}</span>
                  <span className="whitespace-nowrap font-mono text-[10px] text-ink-faint">
                    {new Date(r.dueAt).toLocaleString()}
                  </span>
                  <span className="whitespace-nowrap rounded border border-line2 px-1.5 py-px font-mono text-[10px] capitalize text-ink-dim">
                    {r.status}
                  </span>
                </div>
              ))}
          </div>
        )}

        <div className="mb-3">
          <Label>Calls</Label>
        </div>
        {hasCalls ? (
          <div className="rounded-lg border border-hairline bg-panel px-3.5 py-1.5">
            {data.calls.map((call) => {
              const pips = pipsFromScorecard(call.scorecard);
              return (
                <Link
                  key={call.id}
                  href={`/calls/${call.id}`}
                  className="flex items-center gap-2 border-b border-hairline py-2.5 last:border-b-0"
                >
                  <span className="flex-1 font-mono text-[11px] text-ink-dim">{call.id}</span>
                  <span className="font-mono text-[10px] text-ink-faint">{callOutcome(call.scorecard)}</span>
                  {pips && (
                    <div className="flex gap-[3px]">
                      {pips.map((p) => (
                        <span
                          key={p.letter}
                          className={`flex h-[18px] w-[18px] items-center justify-center rounded font-mono text-[9px] ${
                            p.ok ? "bg-green/20 text-green" : "border border-escalate/45 text-escalate"
                          }`}
                        >
                          {p.letter}
                        </span>
                      ))}
                    </div>
                  )}
                  <span className="text-[13px] text-ink-faint">→</span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-line2 p-3.5 text-center text-xs text-ink-faint">
            No calls placed yet
          </div>
        )}
      </div>

      <ConfirmDialog
        open={modal === "takeover"}
        title="Take over case"
        message="You're taking over this case. Nomos will stop acting autonomously — handling and resolving it is now your responsibility."
        confirmLabel="Got it"
        confirmVariant="primary"
        hideCancel
        onConfirm={() => setModal(null)}
        onClose={() => setModal(null)}
      />
      <ConfirmDialog
        open={modal === "resolve"}
        title="Resolve case"
        message="This closes the case and can't be undone. Are you sure you want to resolve it?"
        confirmLabel="Close case"
        onConfirm={resolve}
        onClose={() => setModal(null)}
      />
    </div>
  );
}
