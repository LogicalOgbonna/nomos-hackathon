import type { ActionLogType } from "@/lib/types";

// Mirrors lib/db/schema.ts actions table (camelCase). API isn't built yet.
export interface ActionItem {
  seq: number;
  type: ActionLogType | string;
  description: string;
  result: string;
}

function resultStyle(result: string): string {
  switch (result) {
    case "success":
      return "text-green";
    case "failed":
      return "text-escalate";
    case "pending":
      return "text-amber";
    default:
      return "text-ink-dim";
  }
}

export function ActionTimeline({ actions }: { actions: ActionItem[] }) {
  if (!actions || actions.length === 0) {
    return <p className="text-sm text-ink-faint">No actions yet.</p>;
  }
  const ordered = [...actions].sort((a, b) => a.seq - b.seq);
  return (
    <ol className="space-y-0 border border-hairline">
      {ordered.map((action) => (
        <li
          key={action.seq}
          className="flex gap-3 border-b border-hairline p-3 last:border-b-0"
        >
          <span className="font-mono text-xs text-ink-faint">{action.seq}</span>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs uppercase tracking-wide text-ink-faint">
                {String(action.type).replace(/_/g, " ")}
              </span>
              <span className={`text-xs font-medium ${resultStyle(action.result)}`}>
                {action.result}
              </span>
            </div>
            <div className="mt-0.5 text-sm">{action.description}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
