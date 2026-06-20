"use client";

import { useState } from "react";

type Feedback = { kind: "idle" | "ok" | "err"; message: string };

// Counterparty routing toggle — visual-only for now (label state). A later unit
// wires this to the personalization webhook's number selection.
type CallTarget = "ai_clerk" | "human";

export default function DemoBar() {
  const [firing, setFiring] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>({
    kind: "idle",
    message: "",
  });
  const [target, setTarget] = useState<CallTarget>("ai_clerk");

  async function fireDueReminders() {
    setFiring(true);
    setFeedback({ kind: "idle", message: "" });
    try {
      const res = await fetch("/api/cron/reminders", {
        method: "POST",
        headers: { "x-demo": "true" },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      let detail = "Due reminders fired.";
      try {
        const data = (await res.json()) as { fired?: number };
        if (typeof data.fired === "number") {
          detail = `Fired ${data.fired} reminder${data.fired === 1 ? "" : "s"}.`;
        }
      } catch {
        // Endpoint may return no/empty body — keep the default message.
      }
      setFeedback({ kind: "ok", message: detail });
    } catch (err) {
      setFeedback({
        kind: "err",
        message: `Failed to fire reminders: ${
          err instanceof Error ? err.message : "unknown error"
        }`,
      });
    } finally {
      setFiring(false);
    }
  }

  return (
    <div className="mb-10 border border-[#0a0a0a] bg-[#fafaf8]">
      <div className="flex flex-wrap items-center gap-4 border-b border-[#0a0a0a] bg-[#0a0a0a] px-4 py-2">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#fafaf8]">
          Demo controls
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-4 px-4 py-4">
        <button
          type="button"
          onClick={fireDueReminders}
          disabled={firing}
          className="border border-[#0a0a0a] bg-[#0a0a0a] px-4 py-2 text-sm font-semibold uppercase tracking-wider text-[#fafaf8] transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {firing ? "Firing…" : "Fire due reminders now"}
        </button>

        <div
          className="flex items-stretch border border-[#0a0a0a]"
          role="group"
          aria-label="Counterparty number"
        >
          <span className="flex items-center border-r border-[#0a0a0a] bg-[#0a0a0a] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#fafaf8]">
            Counterparty
          </span>
          <button
            type="button"
            onClick={() => setTarget("ai_clerk")}
            aria-pressed={target === "ai_clerk"}
            className={`px-3 py-2 text-sm font-semibold uppercase tracking-wider ${
              target === "ai_clerk"
                ? "bg-[#0a0a0a] text-[#fafaf8]"
                : "bg-[#fafaf8] text-[#0a0a0a]"
            }`}
          >
            AI clerk
          </button>
          <button
            type="button"
            onClick={() => setTarget("human")}
            aria-pressed={target === "human"}
            className={`border-l border-[#0a0a0a] px-3 py-2 text-sm font-semibold uppercase tracking-wider ${
              target === "human"
                ? "bg-[#0a0a0a] text-[#fafaf8]"
                : "bg-[#fafaf8] text-[#0a0a0a]"
            }`}
          >
            Human number
          </button>
        </div>
      </div>

      {feedback.kind !== "idle" && (
        <div
          role="status"
          className={`border-t border-[#0a0a0a] px-4 py-2 text-sm ${
            feedback.kind === "ok"
              ? "bg-[#0a0a0a] text-[#fafaf8]"
              : "bg-[#fafaf8] text-[#0a0a0a]"
          }`}
        >
          {feedback.message}
        </div>
      )}
    </div>
  );
}
