type EntityKind = "supplier" | "dso" | "meter_operator" | "user";

interface Refs {
  users: { supplierId: string; maloId?: string }[];
  cases: { customerId: string }[];
  supplierDsos: { supplierId: string; dsoId: string }[];
}

export function dependencyBlock(
  kind: EntityKind,
  id: string,
  refs: Refs,
): string | null {
  if (kind === "supplier") {
    const u = refs.users.filter((x) => x.supplierId === id).length;
    const links = refs.supplierDsos.filter((x) => x.supplierId === id).length;
    if (u > 0) return `Can't delete — ${u} user${u === 1 ? "" : "s"} reference this supplier.`;
    if (links > 0) return `Can't delete — supplier still links ${links} DSO${links === 1 ? "" : "s"}.`;
  }
  if (kind === "dso") {
    const links = refs.supplierDsos.filter((x) => x.dsoId === id).length;
    if (links > 0) return `Can't delete — ${links} supplier${links === 1 ? "" : "s"} link this DSO.`;
  }
  if (kind === "user") {
    const c = refs.cases.filter((x) => x.customerId === id).length;
    if (c > 0) return `Can't delete — ${c} case${c === 1 ? "" : "s"} reference this user.`;
  }
  return null;
}

export function allowedDsoIds(
  supplierId: string,
  links: { supplierId: string; dsoId: string }[],
): string[] {
  return links.filter((l) => l.supplierId === supplierId).map((l) => l.dsoId);
}
