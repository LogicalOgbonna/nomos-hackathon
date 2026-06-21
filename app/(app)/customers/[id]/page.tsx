import Link from "next/link";
import { headers } from "next/headers";
import { StatusBadge } from "@/components/case/StatusBadge";

export const dynamic = "force-dynamic";

interface CustomerCase {
  id: string;
  title: string;
  intent: string;
  status: string;
}

interface CustomerDetail {
  id: string;
  name: string;
  email: string;
  address: string;
  billingAddress: string | null;
  status: string;
  supplierId: string;
  maloId: string;
  cases: CustomerCase[];
}

async function fetchCustomer(id: string): Promise<CustomerDetail | null> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = host ? `${proto}://${host}` : process.env.PUBLIC_URL || "";
  try {
    const res = await fetch(`${base}/api/customers/${id}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as CustomerDetail;
  } catch {
    return null;
  }
}

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await fetchCustomer(id);

  if (!data) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
        <Link href="/cases" className="text-xs text-ink-faint hover:text-ink-dim">
          ← Back to board
        </Link>
        <div className="mt-6 border border-dashed border-line2 p-10 text-center">
          <p className="text-sm font-medium">Customer not found.</p>
          <p className="mt-1 text-xs text-ink-faint">
            It may not exist, or the API is unavailable.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
      <div className="max-w-3xl">
        <Link href="/cases" className="text-xs text-ink-faint hover:text-ink-dim">
          ← Back to board
        </Link>

        <header className="mt-3 border-b border-hairline pb-4">
          <div className="font-mono text-xs text-ink-faint">{data.id}</div>
          <h1 className="mt-1 text-lg font-semibold">{data.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-dim">
            <span>{data.email}</span>
            <StatusBadge status={data.status} />
          </div>
        </header>

        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-faint">
            Details
          </h2>
          <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-card border border-hairline bg-hairline text-sm sm:grid-cols-2">
            <Detail label="Address" value={data.address} />
            <Detail label="Billing address" value={data.billingAddress || "—"} />
            <Detail label="Supplier" value={data.supplierId} mono />
            <Detail label="MaLo" value={data.maloId} mono />
          </dl>
        </section>

        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-faint">
            Cases
          </h2>
          {data.cases.length === 0 ? (
            <p className="text-sm text-ink-faint">No cases yet.</p>
          ) : (
            <ul className="border border-hairline">
              {data.cases.map((c) => (
                <li key={c.id} className="border-b border-hairline last:border-b-0">
                  <Link
                    href={`/cases/${c.id}`}
                    className="flex items-center justify-between gap-3 p-3 hover:bg-raised"
                  >
                    <span className="text-sm">
                      {c.title || (
                        <span className="capitalize">{c.intent.replace(/_/g, " ")}</span>
                      )}
                    </span>
                    <span className="capitalize text-xs text-ink-dim">{c.status}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Detail({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="bg-panel p-3">
      <dt className="text-xs text-ink-faint">{label}</dt>
      <dd className={`mt-1 ${mono ? "font-mono text-xs" : "text-sm"} text-ink-dim`}>
        {value}
      </dd>
    </div>
  );
}
