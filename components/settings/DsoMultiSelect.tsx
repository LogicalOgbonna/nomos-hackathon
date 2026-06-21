"use client";
import { Chip } from "@/components/ui/Chip";

export function DsoMultiSelect({
  dsos, selected, onChange,
}: {
  dsos: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <div className="flex flex-wrap gap-2">
      {dsos.map((d) => {
        const on = selected.includes(d.id);
        return (
          <button key={d.id} type="button" onClick={() => toggle(d.id)}
            className={`rounded-full border px-2.5 py-0.5 text-xs ${on ? "border-voltage bg-voltage/10" : "border-hairline text-ink/60"}`}>
            {d.name}
          </button>
        );
      })}
      {dsos.length === 0 ? <span className="text-xs text-ink/40">No DSOs yet — create one first.</span> : null}
    </div>
  );
}
