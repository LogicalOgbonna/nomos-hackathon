import { describe, expect, it } from "vitest";
import {
  AI_DISCLOSURE_PHRASE,
  clerkSystemPrompt,
  nomosFirstMessage,
  nomosSystemPrompt,
  spellDigitsDe,
  type NomosCase,
} from "@/lib/voice/prompts";

const MALO = "51238401124";

const baseCase: NomosCase = {
  address: "Musterstraße 4, 80331 München",
  malo: MALO,
  registrationSentOn: "2026-05-02",
  requestedStartDate: "2026-06-01",
  counterparty: "dso",
  reason: "Die Netzanmeldung hängt fest.",
};

describe("spellDigitsDe", () => {
  it("spells digits one by one in German", () => {
    expect(spellDigitsDe("0123456789")).toBe(
      "null - eins - zwei - drei - vier - fünf - sechs - sieben - acht - neun",
    );
  });

  it("strips non-digits", () => {
    expect(spellDigitsDe("DE-51 23")).toBe("fünf - eins - zwei - drei");
  });
});

describe("nomosSystemPrompt", () => {
  const prompt = nomosSystemPrompt(baseCase);

  it("discloses the AI as the first utterance", () => {
    expect(prompt).toContain(AI_DISCLOSURE_PHRASE);
  });

  it("contains the raw MaLo", () => {
    expect(prompt).toContain(MALO);
  });

  it("contains the MaLo spelled digit-by-digit", () => {
    expect(prompt).toContain(spellDigitsDe(MALO));
  });

  it("instructs to read back numbers the clerk gives", () => {
    expect(prompt.toLowerCase()).toContain("zurück");
  });

  it("encodes the diagnosis + next-step win condition", () => {
    expect(prompt.toLowerCase()).toContain("diagnose");
    expect(prompt.toLowerCase()).toContain("nächsten schritt");
  });

  it("offers the four facts including address", () => {
    expect(prompt).toContain(baseCase.address);
  });
});

describe("nomosFirstMessage", () => {
  it("opens with the AI disclosure phrase", () => {
    const msg = nomosFirstMessage(baseCase);
    expect(msg).toContain(AI_DISCLOSURE_PHRASE);
  });
});

describe("clerkSystemPrompt", () => {
  const reveals =
    "Der Zähler wurde am 18.05. ausgebaut, die Marktlokation ist tot.";
  const prompt = clerkSystemPrompt({
    counterparty: "dso",
    identity: "Helga, 54, Sachbearbeiterin",
    reveals,
  });

  it("injects the seeded reveals text", () => {
    expect(prompt).toContain(reveals);
  });

  it("requires address + MaLo before revealing", () => {
    expect(prompt).toContain("Marktlokation");
    expect(prompt.toLowerCase()).toContain("identität");
  });

  it("uses a custom requires when provided", () => {
    const custom = clerkSystemPrompt({
      counterparty: "supplier",
      identity: "Klaus",
      reveals: "egal",
      requires: "die Kundennummer",
    });
    expect(custom).toContain("die Kundennummer");
  });
});
