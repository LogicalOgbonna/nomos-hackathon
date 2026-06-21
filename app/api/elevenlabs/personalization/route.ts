import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { dsos, meterOperators, suppliers } from "@/lib/db/schema";
import { getPendingCallContext } from "@/lib/db/cases";
import { buildPersonalizationResponse } from "@/lib/voice/clerkPersona";
import {
  COUNTERPARTIES,
  type Counterparty,
  type GroundTruth,
  type GroundTruthLeg,
} from "@/lib/types";

// ---------------------------------------------------------------------------
// U6 — ElevenLabs Twilio personalization webhook (spec §4).
//
// During the inbound ring ElevenLabs POSTs { caller_id, called_number,
// agent_id, call_sid }. We correlate to the active outbound call's case +
// counterparty and return the clerk persona seeded with this case's
// ground-truth answer key, so the clerk agent answers AS the right entity.
// ---------------------------------------------------------------------------

const GENERIC_IDENTITY: Record<Counterparty, string> = {
  dso: "Helga, Sachbearbeiterin beim Netzbetreiber",
  supplier: "Helga, Sachbearbeiterin beim Lieferanten",
  meter_operator: "Helga, Sachbearbeiterin beim Messstellenbetreiber",
};

function isCounterparty(value: string): value is Counterparty {
  return (COUNTERPARTIES as readonly string[]).includes(value);
}

/** Resolve the clerk's human identity (entity name) for the given leg. */
async function resolveIdentity(
  counterparty: Counterparty,
  counterpartyId: string | null,
): Promise<string> {
  if (counterpartyId) {
    try {
      if (counterparty === "dso") {
        const r = (await db
          .select({ name: dsos.name })
          .from(dsos)
          .where(eq(dsos.id, counterpartyId))
          .limit(1)) as Array<{ name: string }>;
        if (r[0]?.name) return `Helga, Sachbearbeiterin bei ${r[0].name}`;
      } else if (counterparty === "supplier") {
        const r = (await db
          .select({ name: suppliers.name })
          .from(suppliers)
          .where(eq(suppliers.id, counterpartyId))
          .limit(1)) as Array<{ name: string }>;
        if (r[0]?.name) return `Helga, Sachbearbeiterin bei ${r[0].name}`;
      } else {
        const r = (await db
          .select({ name: meterOperators.name })
          .from(meterOperators)
          .where(eq(meterOperators.id, counterpartyId))
          .limit(1)) as Array<{ name: string }>;
        if (r[0]?.name) return `Helga, Sachbearbeiterin bei ${r[0].name}`;
      }
    } catch {
      // fall through to the generic identity
    }
  }
  return GENERIC_IDENTITY[counterparty];
}

export async function POST(_req: Request) {
  try {
    const pending = await getPendingCallContext();

    // No active outbound call → return a minimal generic clerk persona.
    if (!pending) {
      const response = buildPersonalizationResponse({
        counterparty: "dso",
        identity: GENERIC_IDENTITY.dso,
        ground: {
          reveals:
            "Du hast keine spezifischen Fallinformationen; bleibe höflich, frage nach der Marktlokation (MaLo) und dem Anliegen.",
        },
      });
      return NextResponse.json(response);
    }

    const counterparty: Counterparty = isCounterparty(pending.counterparty)
      ? pending.counterparty
      : "dso";

    const identity = await resolveIdentity(
      counterparty,
      pending.case.currentCounterpartyId,
    );

    // Build the clerk ground-truth leg from case.groundTruth[counterparty].
    const groundTruth = (pending.case.groundTruth ?? {}) as GroundTruth;
    const leg: GroundTruthLeg | undefined = groundTruth[counterparty];

    const reveals =
      leg?.reveals ??
      "Du hast keine spezifischen Fallinformationen; bleibe höflich und frage nach der Marktlokation (MaLo).";

    const response = buildPersonalizationResponse({
      counterparty,
      identity,
      ground: { reveals, requires: leg?.requires },
    });

    return NextResponse.json(response);
  } catch (err) {
    // Degrade to a generic persona rather than 500 — the ring must continue.
    const response = buildPersonalizationResponse({
      counterparty: "dso",
      identity: GENERIC_IDENTITY.dso,
      ground: {
        reveals:
          "Du hast keine spezifischen Fallinformationen; bleibe höflich und frage nach der Marktlokation (MaLo).",
      },
    });
    return NextResponse.json(response, {
      headers: {
        "x-personalization-fallback":
          err instanceof Error ? err.message.slice(0, 200) : "error",
      },
    });
  }
}
