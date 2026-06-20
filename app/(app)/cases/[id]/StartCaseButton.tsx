"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function StartCaseButton({ caseId }: { caseId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/cases/${caseId}/start`, { method: "POST" });
      if (!res.ok) throw new Error(`Start failed (${res.status})`);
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
        disabled={loading}
        className="border border-[var(--ink)] bg-[var(--ink)] px-4 py-1.5 text-sm font-medium text-[var(--paper)] transition-opacity hover:opacity-80 disabled:opacity-50"
      >
        {loading ? "Starting…" : "Start case"}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
