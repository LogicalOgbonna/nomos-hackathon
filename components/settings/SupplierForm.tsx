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

  async function save() {
    setBusy(true);
    const url = initial?.id ? `/api/admin/suppliers/${initial.id}` : "/api/admin/suppliers";
    await fetch(url, { method: initial?.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone, isSelf, dsoIds }) });
    setBusy(false); onDone();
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
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={busy || !name} onClick={save}>{busy ? "Saving…" : "Save"}</Button>
      </div>
    </Drawer>
  );
}
