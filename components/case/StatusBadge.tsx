import type { CaseState } from "@/lib/types";

// Colored pill per the 6 case states (spec §7). Monochrome-friendly, stark.
const STATE_STYLES: Record<CaseState, { label: string; className: string }> = {
  open: { label: "Open", className: "border-neutral-400 bg-neutral-100 text-neutral-700" },
  calling: { label: "Calling", className: "border-blue-500 bg-blue-50 text-blue-700" },
  processing: { label: "Processing", className: "border-amber-500 bg-amber-50 text-amber-700" },
  waiting: { label: "Waiting", className: "border-violet-500 bg-violet-50 text-violet-700" },
  needs_human: { label: "Needs human", className: "border-red-500 bg-red-50 text-red-700" },
  closed: { label: "Closed", className: "border-emerald-600 bg-emerald-50 text-emerald-700" },
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATE_STYLES[status as CaseState] ?? {
    label: status,
    className: "border-neutral-400 bg-neutral-100 text-neutral-700",
  };
  return (
    <span
      className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium uppercase tracking-wide ${style.className}`}
    >
      {style.label}
    </span>
  );
}
