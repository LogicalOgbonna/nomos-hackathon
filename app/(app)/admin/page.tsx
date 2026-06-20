import { headers } from "next/headers";
import EntityTables, {
  type Supplier,
  type Dso,
  type MeterOperator,
  type Customer,
  type MarketLocation,
  type Meter,
} from "@/components/admin/EntityTables";
import DemoBar from "@/components/admin/DemoBar";

export const dynamic = "force-dynamic";

interface EntitiesResponse {
  suppliers: Supplier[];
  dsos: Dso[];
  meterOperators: MeterOperator[];
  customers: Customer[];
  marketLocations: MarketLocation[];
  meters: Meter[];
}

async function fetchEntities(): Promise<EntitiesResponse | null> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const proto = h.get("x-forwarded-proto") ?? "http";
    const base = host ? `${proto}://${host}` : "";

    const res = await fetch(`${base}/api/admin/entities`, {
      cache: "no-store",
    });
    if (!res.ok) return null;

    const data = (await res.json()) as Partial<EntitiesResponse>;
    return {
      suppliers: data.suppliers ?? [],
      dsos: data.dsos ?? [],
      meterOperators: data.meterOperators ?? [],
      customers: data.customers ?? [],
      marketLocations: data.marketLocations ?? [],
      meters: data.meters ?? [],
    };
  } catch {
    return null;
  }
}

export default async function AdminPage() {
  const entities = await fetchEntities();

  return (
    <main className="mx-auto max-w-5xl px-6 py-10 text-[#0a0a0a]">
      <header className="mb-8 border-b-2 border-[#0a0a0a] pb-4">
        <h1 className="text-2xl font-bold uppercase tracking-[0.2em]">
          World Admin
        </h1>
        <p className="mt-1 text-sm text-[#0a0a0a]/60">
          Suppliers, DSOs, meter operators, customers, MaLos &amp; meters.
        </p>
      </header>

      <DemoBar />

      {entities ? (
        <EntityTables
          suppliers={entities.suppliers}
          dsos={entities.dsos}
          meterOperators={entities.meterOperators}
          customers={entities.customers}
          marketLocations={entities.marketLocations}
          meters={entities.meters}
        />
      ) : (
        <div className="border border-[#0a0a0a] bg-[#fafaf8] px-6 py-10 text-center">
          <p className="text-sm font-semibold uppercase tracking-wider">
            No world data
          </p>
          <p className="mt-2 text-sm text-[#0a0a0a]/60">
            Could not load entities from{" "}
            <code className="bg-[#0a0a0a] px-1 py-0.5 text-[#fafaf8]">
              /api/admin/entities
            </code>
            . Seed the database (e.g. <code>npm run seed</code>) and reload.
          </p>
        </div>
      )}
    </main>
  );
}
