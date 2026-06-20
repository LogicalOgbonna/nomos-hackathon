import { z } from "zod";
import { USER_STATUSES } from "@/lib/types";

export const SupplierInput = z.object({
  name: z.string().min(1),
  phone: z.string().min(1),
  isSelf: z.boolean().default(false),
  dsoIds: z.array(z.string()).default([]),
});

export const DsoInput = z.object({
  name: z.string().min(1),
  phone: z.string().min(1),
  ivrMenu: z.array(z.object({ digit: z.string(), label: z.string() })).nullable().default(null),
});

export const MeterOperatorInput = z.object({
  name: z.string().min(1),
  phone: z.string().min(1),
});

export const UserInput = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  address: z.string().min(1),
  billingAddress: z.string().nullable().default(null),
  status: z.enum(USER_STATUSES).default("active"),
  supplierId: z.string().min(1),
  maloId: z.string().regex(/^\d{11}$/, "MaLo must be 11 digits"),
  maloAddress: z.string().min(1),
  meterNumber: z.string().min(1),
  meterOperatorId: z.string().min(1),
  meterStatus: z.enum(["active", "removed", "construction"]).default("active"),
});

export type SupplierInputT = z.infer<typeof SupplierInput>;
export type DsoInputT = z.infer<typeof DsoInput>;
export type MeterOperatorInputT = z.infer<typeof MeterOperatorInput>;
export type UserInputT = z.infer<typeof UserInput>;
