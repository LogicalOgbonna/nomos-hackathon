import Link from "next/link";
import { LivePulse } from "@/components/ui/LivePulse";
import { Button } from "@/components/ui/Button";

export function LiveNowCard({ items }: { items: { id: string; title: string; counterparty: string | null }[] }) {
  return (
    <div className="rounded-card border border-hairline bg-white p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-ink/50">
        {items.length > 0 ? <LivePulse /> : null} Live now
      </div>
      {items.length === 0 ? (
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm text-ink/50">No active calls</span>
          <Link href="/cases"><Button variant="primary">Start a case</Button></Link>
        </div>
      ) : (
        <ul className="mt-2 space-y-1">
          {items.map((c) => (
            <li key={c.id} className="flex items-center gap-2 text-sm">
              <LivePulse />
              <Link href={`/cases/${c.id}`} className="hover:underline">{c.title}</Link>
              <span className="font-mono text-xs text-ink/40">→ {c.counterparty ?? "?"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
