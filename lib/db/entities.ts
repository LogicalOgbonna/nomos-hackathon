import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  suppliers, dsos, meterOperators, users, marketLocations, meters,
  supplierDsos, cases,
} from "@/lib/db/schema";
import { dependencyBlock } from "@/lib/db/guards";
import type {
  SupplierInputT, DsoInputT, MeterOperatorInputT, UserInputT,
} from "@/lib/validation/entities";

const rid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}`;

// ---- Suppliers ----
export async function createSupplier(input: SupplierInputT) {
  const id = rid("sup");
  await db.insert(suppliers).values({ id, name: input.name, phone: input.phone, isSelf: input.isSelf });
  if (input.dsoIds.length)
    await db.insert(supplierDsos).values(input.dsoIds.map((dsoId) => ({ supplierId: id, dsoId })));
  return { id };
}

export async function updateSupplier(id: string, input: SupplierInputT) {
  await db.update(suppliers).set({ name: input.name, phone: input.phone, isSelf: input.isSelf }).where(eq(suppliers.id, id));
  await db.delete(supplierDsos).where(eq(supplierDsos.supplierId, id));
  if (input.dsoIds.length)
    await db.insert(supplierDsos).values(input.dsoIds.map((dsoId) => ({ supplierId: id, dsoId })));
  return { id };
}

export async function deleteSupplier(id: string) {
  const refs = {
    users: await db.select({ supplierId: users.supplierId }).from(users),
    cases: [] as { customerId: string }[],
    supplierDsos: await db.select().from(supplierDsos),
  };
  const block = dependencyBlock("supplier", id, refs);
  if (block) throw new Error(block);
  await db.delete(suppliers).where(eq(suppliers.id, id));
}

// ---- DSOs ----
export async function createDso(input: DsoInputT) {
  const id = rid("dso");
  await db.insert(dsos).values({ id, name: input.name, phone: input.phone, ivrMenu: input.ivrMenu });
  return { id };
}
export async function updateDso(id: string, input: DsoInputT) {
  await db.update(dsos).set({ name: input.name, phone: input.phone, ivrMenu: input.ivrMenu }).where(eq(dsos.id, id));
  return { id };
}
export async function deleteDso(id: string) {
  const refs = { users: [], cases: [], supplierDsos: await db.select().from(supplierDsos) };
  const block = dependencyBlock("dso", id, refs);
  if (block) throw new Error(block);
  await db.delete(dsos).where(eq(dsos.id, id));
}

// ---- Meter operators ----
export async function createMeterOperator(input: MeterOperatorInputT) {
  const id = rid("mop");
  await db.insert(meterOperators).values({ id, name: input.name, phone: input.phone });
  return { id };
}
export async function updateMeterOperator(id: string, input: MeterOperatorInputT) {
  await db.update(meterOperators).set({ name: input.name, phone: input.phone }).where(eq(meterOperators.id, id));
  return { id };
}
export async function deleteMeterOperator(id: string) {
  await db.delete(meterOperators).where(eq(meterOperators.id, id));
}

// ---- Users (upserts nested MaLo + meter) ----
export async function createUser(input: UserInputT) {
  const id = rid("usr");
  await upsertGrid(input);
  await db.insert(users).values({
    id, name: input.name, email: input.email, address: input.address,
    billingAddress: input.billingAddress, status: input.status,
    supplierId: input.supplierId, maloId: input.maloId,
  });
  return { id };
}
export async function updateUser(id: string, input: UserInputT) {
  await upsertGrid(input);
  await db.update(users).set({
    name: input.name, email: input.email, address: input.address,
    billingAddress: input.billingAddress, status: input.status,
    supplierId: input.supplierId, maloId: input.maloId,
  }).where(eq(users.id, id));
  return { id };
}
export async function deleteUser(id: string) {
  const refs = {
    users: [], supplierDsos: [],
    cases: await db.select({ customerId: cases.customerId }).from(cases),
  };
  const block = dependencyBlock("user", id, refs);
  if (block) throw new Error(block);
  await db.delete(users).where(eq(users.id, id));
}

async function upsertGrid(input: UserInputT) {
  const malo = await db.select().from(marketLocations).where(eq(marketLocations.id, input.maloId));
  // MaLo's DSO = the user's supplier's first linked DSO (constrained in the form).
  const links = await db.select().from(supplierDsos).where(eq(supplierDsos.supplierId, input.supplierId));
  const dsoId = links[0]?.dsoId ?? (await db.select().from(dsos))[0]?.id;
  if (malo.length === 0) {
    await db.insert(marketLocations).values({ id: input.maloId, address: input.maloAddress, dsoId });
  } else {
    await db.update(marketLocations).set({ address: input.maloAddress }).where(eq(marketLocations.id, input.maloId));
  }
  const meter = await db.select().from(meters).where(eq(meters.meterNumber, input.meterNumber));
  if (meter.length === 0) {
    await db.insert(meters).values({
      meterNumber: input.meterNumber, maloId: input.maloId,
      meterOperatorId: input.meterOperatorId, status: input.meterStatus,
    });
  } else {
    await db.update(meters).set({
      maloId: input.maloId, meterOperatorId: input.meterOperatorId, status: input.meterStatus,
    }).where(eq(meters.meterNumber, input.meterNumber));
  }
}

// ---- Status→case bridge ----
export async function createCaseFromUser(userId: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u) throw new Error("User not found");
  const links = await db.select().from(supplierDsos).where(eq(supplierDsos.supplierId, u.supplierId));
  const dsoId = links[0]?.dsoId ?? null;
  const id = rid("case");
  await db.insert(cases).values({
    id, customerId: u.id,
    intent: u.status === "needs_info" ? "missing_info" : "registration_failure",
    source: "system",
    title: `Resolve missing info for ${u.name}`,
    priority: "high", status: "open",
    currentCounterpartyType: "dso", currentCounterpartyId: dsoId,
    registrationStatus: "failed",
  });
  return { id };
}
