import Link from "next/link";

export function NeedsHumanCard({ items }: { items: { id: string; title: string }[] }) {
  if (items.length === 0)
    return (
      <div className="rounded-card border border-hairline bg-white p-4">
        <div className="text-xs uppercase tracking-wider text-ink/50">Needs human</div>
        <div className="mt-2 font-display text-lg">All clear ✓</div>
      </div>
    );
  return (
    <div className="rounded-card border border-escalate/50 bg-escalate/5 p-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-escalate">⚠ Needs human · {items.length}</div>
      <ul className="mt-2 space-y-1">
        {items.map((c) => (
          <li key={c.id}><Link href={`/cases/${c.id}`} className="text-sm hover:underline">{c.title}</Link></li>
        ))}
      </ul>
    </div>
  );
}
