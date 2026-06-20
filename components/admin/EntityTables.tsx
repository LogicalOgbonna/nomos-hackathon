// Renders the six world-entity arrays as bordered monochrome tables.
// Local interfaces mirror lib/db/schema.ts column names (camelCase).

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  isSelf: boolean;
}

export interface Dso {
  id: string;
  name: string;
  phone: string;
}

export interface MeterOperator {
  id: string;
  name: string;
  phone: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  supplierId: string;
  maloId: string;
}

export interface MarketLocation {
  id: string;
  address: string;
  dsoId: string;
}

export interface Meter {
  meterNumber: string;
  maloId: string;
  status: string;
}

export interface EntityTablesProps {
  suppliers: Supplier[];
  dsos: Dso[];
  meterOperators: MeterOperator[];
  customers: Customer[];
  marketLocations: MarketLocation[];
  meters: Meter[];
}

interface Column<T> {
  key: keyof T;
  label: string;
}

function EntityTable<T>({
  title,
  rows,
  columns,
  rowKey,
}: {
  title: string;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
}) {
  return (
    <section className="mb-10">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-sm font-bold uppercase tracking-[0.15em] text-[#0a0a0a]">
          {title}
        </h2>
        <span className="text-xs text-[#0a0a0a]/60">{rows.length}</span>
      </div>
      <div className="overflow-x-auto border border-[#0a0a0a]">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#0a0a0a] bg-[#0a0a0a] text-[#fafaf8]">
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  className="px-3 py-2 text-left font-semibold uppercase tracking-wider"
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-3 py-3 text-[#0a0a0a]/50"
                >
                  No rows.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  className="border-b border-[#0a0a0a]/20 last:border-b-0"
                >
                  {columns.map((col) => {
                    const value = row[col.key];
                    return (
                      <td
                        key={String(col.key)}
                        className="px-3 py-2 align-top text-[#0a0a0a]"
                      >
                        {typeof value === "boolean"
                          ? value
                            ? "yes"
                            : "no"
                          : value == null
                            ? "—"
                            : String(value)}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function EntityTables({
  suppliers,
  dsos,
  meterOperators,
  customers,
  marketLocations,
  meters,
}: EntityTablesProps) {
  return (
    <div>
      <EntityTable<Supplier>
        title="Suppliers"
        rows={suppliers}
        rowKey={(r) => r.id}
        columns={[
          { key: "name", label: "Name" },
          { key: "phone", label: "Phone" },
          { key: "isSelf", label: "Is Self" },
        ]}
      />
      <EntityTable<Dso>
        title="DSOs"
        rows={dsos}
        rowKey={(r) => r.id}
        columns={[
          { key: "name", label: "Name" },
          { key: "phone", label: "Phone" },
        ]}
      />
      <EntityTable<MeterOperator>
        title="Meter Operators"
        rows={meterOperators}
        rowKey={(r) => r.id}
        columns={[
          { key: "name", label: "Name" },
          { key: "phone", label: "Phone" },
        ]}
      />
      <EntityTable<Customer>
        title="Customers"
        rows={customers}
        rowKey={(r) => r.id}
        columns={[
          { key: "name", label: "Name" },
          { key: "email", label: "Email" },
          { key: "supplierId", label: "Supplier ID" },
          { key: "maloId", label: "MaLo ID" },
        ]}
      />
      <EntityTable<MarketLocation>
        title="Market Locations (MaLos)"
        rows={marketLocations}
        rowKey={(r) => r.id}
        columns={[
          { key: "id", label: "MaLo ID" },
          { key: "address", label: "Address" },
          { key: "dsoId", label: "DSO ID" },
        ]}
      />
      <EntityTable<Meter>
        title="Meters"
        rows={meters}
        rowKey={(r) => r.meterNumber}
        columns={[
          { key: "meterNumber", label: "Meter Number" },
          { key: "maloId", label: "MaLo ID" },
          { key: "status", label: "Status" },
        ]}
      />
    </div>
  );
}
