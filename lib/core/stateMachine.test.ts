import { describe, it, expect } from "vitest";
import { transition, LEGAL_TRANSITIONS } from "@/lib/core/stateMachine";
import type { CaseState } from "@/lib/types";

describe("LEGAL_TRANSITIONS", () => {
  it("encodes the spec §7 transition table", () => {
    expect(LEGAL_TRANSITIONS.open).toEqual(["calling"]);
    expect(LEGAL_TRANSITIONS.calling).toEqual(["processing"]);
    expect(LEGAL_TRANSITIONS.processing).toEqual([
      "calling",
      "waiting",
      "needs_human",
      "closed",
    ]);
    expect(LEGAL_TRANSITIONS.waiting).toEqual(["calling"]);
    expect(LEGAL_TRANSITIONS.needs_human).toEqual([]);
    expect(LEGAL_TRANSITIONS.closed).toEqual([]);
  });
});

describe("transition — legal moves", () => {
  const legal: [CaseState, CaseState][] = [
    ["open", "calling"],
    ["calling", "processing"],
    ["processing", "calling"],
    ["processing", "waiting"],
    ["processing", "needs_human"],
    ["processing", "closed"],
    ["waiting", "calling"],
  ];

  for (const [from, to] of legal) {
    it(`${from} → ${to} returns ${to}`, () => {
      expect(transition(from, to)).toBe(to);
    });
  }
});

describe("transition — illegal moves throw", () => {
  const illegal: [CaseState, CaseState][] = [
    ["open", "closed"],
    ["open", "processing"],
    ["closed", "calling"],
    ["needs_human", "calling"],
    ["calling", "closed"],
    ["calling", "waiting"],
    ["waiting", "closed"],
    ["processing", "open"],
  ];

  for (const [from, to] of illegal) {
    it(`${from} → ${to} throws`, () => {
      expect(() => transition(from, to)).toThrow();
    });
  }
});
