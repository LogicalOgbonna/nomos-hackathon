import { describe, expect, it } from "vitest";
import { buildPersonalizationResponse } from "@/lib/voice/clerkPersona";

describe("buildPersonalizationResponse", () => {
  const reveals =
    "Anmeldung eingegangen, aber noch nicht bearbeitet. Vorgangsnummer KL2026.";

  it("for a DSO call returns an override whose prompt contains the seeded reveals", () => {
    const res = buildPersonalizationResponse({
      counterparty: "dso",
      identity: "Helga, 54, Sachbearbeiterin",
      ground: { reveals },
    });

    expect(res.overrides.agent.prompt.prompt).toContain(reveals);
  });

  it("seeds dynamic variables with the counterparty type", () => {
    const res = buildPersonalizationResponse({
      counterparty: "dso",
      identity: "Helga",
      ground: { reveals },
    });

    expect(res.dynamic_variables.counterparty_type).toBe("dso");
    expect(res.overrides.agent.first_message).toBeTruthy();
  });

  it("passes a custom requires into the clerk prompt", () => {
    const res = buildPersonalizationResponse({
      counterparty: "meter_operator",
      identity: "Klaus",
      ground: { reveals, requires: "die Zählernummer" },
    });

    expect(res.overrides.agent.prompt.prompt).toContain("die Zählernummer");
  });
});
