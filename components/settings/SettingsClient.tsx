"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryState, parseAsStringEnum } from "nuqs";
import { DataTable } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { StatusPill } from "@/components/ui/StatusPill";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SupplierForm } from "@/components/settings/SupplierForm";
import { DsoForm } from "@/components/settings/DsoForm";
import { MeterOperatorForm } from "@/components/settings/MeterOperatorForm";
import { UserForm } from "@/components/settings/UserForm";

const TABS = ["Suppliers", "DSOs", "Meter Operators", "Users"] as const;
type Tab = (typeof TABS)[number];

export function SettingsClient({ data }: { data: any }) {
  const [tab, setTab] = useQueryState<Tab>(
    "tab",
    parseAsStringEnum<Tab>([...TABS]).withDefault("Suppliers"),
  );
  const [editing, setEditing] = useState<any | null>(null);
  const [adding, setAdding] = useState(false);
  const [del, setDel] = useState<{ url: string; label: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();

  const linksFor = (sid: string) =>
    (data.supplierDsos ?? []).filter((l: any) => l.supplierId === sid).map((l: any) => l.dsoId);

  async function confirmDelete() {
    if (!del) return;
    const res = await fetch(del.url, { method: "DELETE" });
    if (!res.ok) { const j = await res.json(); setErr(j.error); }
    setDel(null);
    router.refresh();
  }

  return (
    <div>
      <div className="mb-4 flex gap-1 border-b border-hairline">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm ${tab === t ? "border-voltage font-medium" : "border-transparent text-ink/50 hover:text-ink"}`}>
            {t}
          </button>
        ))}
        <div className="ml-auto self-center">
          <Button variant="primary" onClick={() => setAdding(true)}>+ Add</Button>
        </div>
      </div>

      {err ? <div className="mb-3 rounded-control border border-escalate/40 bg-escalate/5 px-3 py-2 text-sm text-escalate">{err}</div> : null}

      {tab === "Suppliers" && (
        <DataTable rows={data.suppliers} rowKey={(r: any) => r.id}
          columns={[
            { key: "name", label: "Name" },
            { key: "phone", label: "Phone", mono: true },
            { key: "isSelf", label: "Self", render: (r: any) => (r.isSelf ? <Chip tone="voltage">Nomos</Chip> : "—") },
            { key: "dsos", label: "DSOs", render: (r: any) => <span className="text-ink/60">{linksFor(r.id).length}</span> },
          ]}
          actions={(r: any) => (
            <div className="flex justify-end gap-2">
              <Button onClick={() => setEditing({ ...r, dsoIds: linksFor(r.id) })}>Edit</Button>
              <Button variant="danger" onClick={() => setDel({ url: `/api/admin/suppliers/${r.id}`, label: r.name })}>Delete</Button>
            </div>
          )} />
      )}

      {tab === "DSOs" && (
        <DataTable rows={data.dsos} rowKey={(r: any) => r.id}
          columns={[{ key: "name", label: "Name" }, { key: "phone", label: "Phone", mono: true }]}
          actions={(r: any) => (
            <div className="flex justify-end gap-2">
              <Button onClick={() => setEditing(r)}>Edit</Button>
              <Button variant="danger" onClick={() => setDel({ url: `/api/admin/dsos/${r.id}`, label: r.name })}>Delete</Button>
            </div>
          )} />
      )}
      {tab === "Meter Operators" && (
        <DataTable rows={data.meterOperators} rowKey={(r: any) => r.id}
          columns={[{ key: "name", label: "Name" }, { key: "phone", label: "Phone", mono: true }]}
          actions={(r: any) => (
            <div className="flex justify-end gap-2">
              <Button onClick={() => setEditing(r)}>Edit</Button>
              <Button variant="danger" onClick={() => setDel({ url: `/api/admin/meter-operators/${r.id}`, label: r.name })}>Delete</Button>
            </div>
          )} />
      )}
      {tab === "Users" && (
        <DataTable rows={data.users} rowKey={(r: any) => r.id}
          columns={[
            { key: "name", label: "Name" },
            { key: "status", label: "Status", render: (r: any) => <StatusPill status={r.status} /> },
            { key: "supplierId", label: "Supplier", mono: true },
            { key: "maloId", label: "MaLo", mono: true },
          ]}
          actions={(r: any) => (
            <div className="flex justify-end gap-2">
              <Button onClick={() => setEditing(r)}>Edit</Button>
              <Button variant="danger" onClick={() => setDel({ url: `/api/admin/users/${r.id}`, label: r.name })}>Delete</Button>
            </div>
          )} />
      )}

      {/* Forms */}
      {(adding || editing) && tab === "Suppliers" && (
        <SupplierForm dsos={data.dsos} initial={editing} onDone={() => { setAdding(false); setEditing(null); router.refresh(); }} onClose={() => { setAdding(false); setEditing(null); }} />
      )}
      {(adding || editing) && tab === "DSOs" && (
        <DsoForm initial={editing} onDone={() => { setAdding(false); setEditing(null); router.refresh(); }} onClose={() => { setAdding(false); setEditing(null); }} />
      )}
      {(adding || editing) && tab === "Meter Operators" && (
        <MeterOperatorForm initial={editing} onDone={() => { setAdding(false); setEditing(null); router.refresh(); }} onClose={() => { setAdding(false); setEditing(null); }} />
      )}
      {(adding || editing) && tab === "Users" && (
        <UserForm suppliers={data.suppliers} dsos={data.dsos} meterOperators={data.meterOperators} supplierDsos={data.supplierDsos ?? []} initial={editing} onDone={() => { setAdding(false); setEditing(null); router.refresh(); }} onClose={() => { setAdding(false); setEditing(null); }} />
      )}

      <ConfirmDialog open={!!del} title="Delete entity"
        message={`Delete "${del?.label}"? This can't be undone.`}
        onConfirm={confirmDelete} onClose={() => setDel(null)} />
    </div>
  );
}
