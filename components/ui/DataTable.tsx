export interface Column<T> {
  key: keyof T | string;
  label: string;
  mono?: boolean;
  render?: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  actions,
  empty = "No rows yet.",
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  actions?: (row: T) => React.ReactNode;
  empty?: string;
}) {
  return (
    <div className="w-full overflow-hidden rounded-card border border-hairline bg-panel">
      <table className="w-full border-collapse text-sm text-ink">
        <thead>
          <tr className="border-b border-hairline text-left text-xs uppercase tracking-wider text-ink-dim">
            {columns.map((c) => (
              <th key={String(c.key)} className="px-4 py-2.5 font-medium">{c.label}</th>
            ))}
            {actions ? <th className="px-4 py-2.5" /> : null}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length + (actions ? 1 : 0)} className="px-4 py-8 text-center text-ink-faint">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={rowKey(row)} className="group border-b border-hairline last:border-0 hover:bg-raised">
                {columns.map((c) => (
                  <td key={String(c.key)} className={`px-4 py-3 align-middle ${c.mono ? "font-mono text-[13px]" : ""}`}>
                    {c.render ? c.render(row) : String((row as Record<string, unknown>)[String(c.key)] ?? "—")}
                  </td>
                ))}
                {actions ? (
                  <td className="px-4 py-3 text-right opacity-0 transition group-hover:opacity-100">{actions(row)}</td>
                ) : null}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
