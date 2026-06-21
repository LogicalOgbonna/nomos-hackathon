"use client";
import { useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { Field, inputClass } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { allowedDsoIds } from "@/lib/db/guards";

const STATUSES = ["active", "incomplete", "needs_info", "onboarding", "blocked"];

export function UserForm({ suppliers, dsos, meterOperators, supplierDsos, initial, onDone, onClose }: any) {
  const [f, setF] = useState({
    name: initial?.name ?? "", email: initial?.email ?? "", address: initial?.address ?? "",
    billingAddress: initial?.billingAddress ?? "", status: initial?.status ?? "active",
    supplierId: initial?.supplierId ?? suppliers[0]?.id ?? "",
    maloId: initial?.maloId ?? "", maloAddress: initial?.maloAddress ?? "",
    meterNumber: initial?.meterNumber ?? "", meterOperatorId: initial?.meterOperatorId ?? meterOperators[0]?.id ?? "",
    meterStatus: initial?.meterStatus ?? "active",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: string, v: any) => setF((s) => ({ ...s, [k]: v }));

  const dsoIds = allowedDsoIds(f.supplierId, supplierDsos);
  const allowedDsos = dsos.filter((d: any) => dsoIds.includes(d.id));

  function parseError(j: any): string {
    if (j.error && typeof j.error === "object") {
      const fieldErrors = Object.values(j.error.fieldErrors ?? {}).flat();
      return "Please check the fields and try again." + (fieldErrors.length ? " " + (fieldErrors[0] as string) : "");
    }
    return typeof j.error === "string" ? j.error : "Something went wrong.";
  }

  async function save() {
    setBusy(true);
    setError(null);
    const url = initial?.id ? `/api/admin/users/${initial.id}` : "/api/admin/users";
    const res = await fetch(url, { method: initial?.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, billingAddress: f.billingAddress || null }) });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(parseError(j));
      setBusy(false);
      return;
    }
    setBusy(false);
    onDone();
  }

  async function makeCase() {
    if (!initial?.id) return;
    setError(null);
    const res = await fetch(`/api/admin/users/${initial.id}/create-case`, { method: "POST" });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(parseError(j));
      return;
    }
    onDone();
  }

  return (
    <Drawer open onClose={onClose} title={initial?.id ? "Edit user" : "New user"}>
      <Field label="Name"><input className={inputClass} value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
      <Field label="Email"><input className={inputClass} value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
      <Field label="Address (Lieferadresse)"><input className={inputClass} value={f.address} onChange={(e) => set("address", e.target.value)} /></Field>
      <Field label="Billing address (Rechnungsadresse)"><input className={inputClass} value={f.billingAddress} onChange={(e) => set("billingAddress", e.target.value)} /></Field>

      <Field label="Supplier" hint="DSO options below are constrained to this supplier.">
        <select className={inputClass} value={f.supplierId} onChange={(e) => set("supplierId", e.target.value)}>
          {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </Field>
      <Field label="DSO (inherited)">
        <select className={inputClass} disabled={allowedDsos.length === 0}>
          {allowedDsos.length === 0 ? <option>— supplier has no DSO regions —</option> : allowedDsos.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </Field>
      <Field label="Status">
        <select className={inputClass} value={f.status} onChange={(e) => set("status", e.target.value)}>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
        </select>
      </Field>

      <div className="my-4 rounded-card border border-hairline bg-white p-3">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink/50">Grid connection</div>
        <Field label="MaLo (11 digits)"><input className={`${inputClass} font-mono`} value={f.maloId} onChange={(e) => set("maloId", e.target.value)} placeholder="50312478901" /></Field>
        <Field label="MaLo address"><input className={inputClass} value={f.maloAddress} onChange={(e) => set("maloAddress", e.target.value)} /></Field>
        <Field label="Meter number"><input className={`${inputClass} font-mono`} value={f.meterNumber} onChange={(e) => set("meterNumber", e.target.value)} /></Field>
        <Field label="Meter operator">
          <select className={inputClass} value={f.meterOperatorId} onChange={(e) => set("meterOperatorId", e.target.value)}>
            {meterOperators.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
        <Field label="Meter status">
          <select className={inputClass} value={f.meterStatus} onChange={(e) => set("meterStatus", e.target.value)}>
            {["active", "removed", "construction"].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
      </div>

      {initial?.id && (f.status === "incomplete" || f.status === "needs_info") ? (
        <Button variant="primary" className="mb-3 w-full" onClick={makeCase}>Create case from missing info →</Button>
      ) : null}

      {error ? <div className="mb-3 rounded-control border border-escalate/40 bg-escalate/5 px-3 py-2 text-sm text-escalate">{error}</div> : null}
      <div className="mt-2 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={busy || !f.name} onClick={save}>{busy ? "Saving…" : "Save"}</Button>
      </div>
    </Drawer>
  );
}
