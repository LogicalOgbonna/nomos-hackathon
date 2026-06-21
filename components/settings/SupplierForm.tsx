"use client";
import { useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { Field, inputClass } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { DsoMultiSelect } from "@/components/settings/DsoMultiSelect";

export function SupplierForm({ dsos, initial, onDone, onClose }: any) {
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [isSelf, setIsSelf] = useState(initial?.isSelf ?? false);
  const [dsoIds, setDsoIds] = useState<string[]>(initial?.dsoIds ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    const url = initial?.id ? `/api/admin/suppliers/${initial.id}` : "/api/admin/suppliers";
    const res = await fetch(url, { method: initial?.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone, isSelf, dsoIds }) });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      if (j.error && typeof j.error === "object") {
        const fieldErrors = Object.values(j.error.fieldErrors ?? {}).flat();
        setError("Please check the fields and try again." + (fieldErrors.length ? " " + (fieldErrors[0] as string) : ""));
      } else {
        setError(typeof j.error === "string" ? j.error : "Something went wrong.");
      }
      setBusy(false);
      return;
    }
    setBusy(false);
    onDone();
  }

  return (
    <Drawer open onClose={onClose} title={initial?.id ? "Edit supplier" : "New supplier"}>
      <Field label="Name"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Phone"><input className={`${inputClass} font-mono`} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
      <Field label="Is Nomos (self)">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isSelf} onChange={(e) => setIsSelf(e.target.checked)} /> This supplier is us</label>
      </Field>
      <Field label="DSO regions served" hint="Users under this supplier inherit these DSOs.">
        <DsoMultiSelect dsos={dsos} selected={dsoIds} onChange={setDsoIds} />
      </Field>
      {error ? <div className="mb-3 rounded-control border border-escalate/40 bg-escalate/5 px-3 py-2 text-sm text-escalate">{error}</div> : null}
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={busy || !name} onClick={save}>{busy ? "Saving…" : "Save"}</Button>
      </div>
    </Drawer>
  );
}
