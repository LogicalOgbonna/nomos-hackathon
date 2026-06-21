import { describe, it, expect } from "vitest";
import { computeKpis } from "@/lib/dashboard/kpis";

const cases = [
  { status: "closed" }, { status: "closed" }, { status: "open" },
  { status: "waiting" }, { status: "needs_human" },
];
const calls = [
  { createdAt: "2026-06-21T08:00:00Z", scorecard: { maloReadbackCorrect: true, helgaScore: 9 } },
  { createdAt: "2026-06-21T09:00:00Z", scorecard: { maloReadbackCorrect: false, helgaScore: 7 } },
  { createdAt: "2026-06-20T09:00:00Z", scorecard: { maloReadbackCorrect: true, helgaScore: 8 } },
];

describe("computeKpis", () => {
  it("resolution rate = closed / total", () => {
    const k = computeKpis(cases, calls, "2026-06-21");
    expect(k.resolutionRate).toBe(40); // 2/5
  });
  it("readback accuracy over scored calls", () => {
    const k = computeKpis(cases, calls, "2026-06-21");
    expect(k.readbackAccuracy).toBe(67); // 2/3 rounded
  });
  it("avg helga over scored calls", () => {
    const k = computeKpis(cases, calls, "2026-06-21");
    expect(k.avgHelga).toBe(8); // (9+7+8)/3
  });
  it("calls today counts only today's", () => {
    const k = computeKpis(cases, calls, "2026-06-21");
    expect(k.callsToday).toBe(2);
  });
  it("open count", () => {
    const k = computeKpis(cases, calls, "2026-06-21");
    expect(k.openCount).toBe(1);
  });
});
