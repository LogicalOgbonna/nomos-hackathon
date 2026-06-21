"use client";
import { useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { Field, inputClass } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";

export function MeterOperatorForm({ initial, onDone, onClose }: any) {
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    const url = initial?.id ? `/api/admin/meter-operators/${initial.id}` : "/api/admin/meter-operators";
    await fetch(url, { method: initial?.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone }) });
    setBusy(false); onDone();
  }
  return (
    <Drawer open onClose={onClose} title={initial?.id ? "Edit meter operator" : "New meter operator"}>
      <Field label="Name"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Phone"><input className={`${inputClass} font-mono`} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={busy || !name} onClick={save}>{busy ? "Saving…" : "Save"}</Button>
      </div>
    </Drawer>
  );
}
