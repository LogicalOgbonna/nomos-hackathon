"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function StartCaseButton({
  caseId,
  status,
}: {
  caseId: string;
  status?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A closed case is terminal — nothing to start.
  if (status === "closed") return null;
  // A call is already in flight; starting another makes no sense.
  const inFlight = status === "calling" || status === "processing";

  async function start() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/cases/${caseId}/start`, { method: "POST" });
      if (!res.ok) {
        // Surface the server's message (e.g. the concurrency-limit text on 429).
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Start failed (${res.status})`);
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Start failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={start}
        disabled={loading || inFlight}
        className="border border-[var(--ink)] bg-[var(--ink)] px-4 py-1.5 text-sm font-medium text-[var(--paper)] transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "Starting…" : inFlight ? "In progress…" : "Start case"}
      </button>
      {error && <span className="text-xs text-escalate">{error}</span>}
    </div>
  );
}
