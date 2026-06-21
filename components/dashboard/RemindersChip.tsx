"use client";
import { useState } from "react";
import { Chip } from "@/components/ui/Chip";
import { LivePulse } from "@/components/ui/LivePulse";

interface Reminder {
  id: string;
  caseId: string;
  reason: string;
}

export function RemindersChip({
  reminders,
  onRefresh,
}: {
  reminders: Reminder[];
  onRefresh: () => void;
}) {
  const [firing, setFiring] = useState<string | null>(null);

  if (reminders.length === 0) return null;

  async function fireNow(id: string) {
    setFiring(id);
    try {
      await fetch(`/api/admin/reminders/${id}/fire`, { method: "POST" });
      onRefresh();
    } finally {
      setFiring(null);
    }
  }

  return (
    <div className="rounded-card border border-hairline bg-white p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-ink/50">
        <LivePulse tone="escalate" />
        Pending reminders · {reminders.length}
      </div>
      <ul className="mt-2 space-y-1.5">
        {reminders.map((r) => (
          <li key={r.id} className="flex items-center gap-2">
            <Chip tone="neutral">
              <span className="font-mono">{r.caseId}</span>
            </Chip>
            <span className="flex-1 truncate text-sm text-ink/70">{r.reason}</span>
            <button
              disabled={firing === r.id}
              onClick={() => fireNow(r.id)}
              className="shrink-0 rounded-control border border-voltage/50 px-2.5 py-0.5 text-xs font-medium text-ink transition hover:bg-voltage/10 disabled:opacity-50"
            >
              {firing === r.id ? "Firing…" : "Fire now"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
