export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="mb-4 block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-ink/60">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-ink/40">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "w-full rounded-control border border-hairline bg-raised px-3 py-2 text-sm text-ink placeholder:text-ink-faint outline-none focus:border-voltage";
