import type { Counterparty } from "@/lib/types";
import { clerkSystemPrompt } from "@/lib/voice/prompts";

// ---------------------------------------------------------------------------
// U3 voice: the counterparty personalization-webhook response (spec §4).
//
// When the single inbound number rings, ElevenLabs hits our personalization
// webhook; we return dynamic_variables + a full system-prompt override that
// makes the clerk agent answer AS the right entity (DSO / supplier / meter
// operator), seeded with this case's ground-truth answer key.
// ---------------------------------------------------------------------------

const COUNTERPARTY_LABEL_DE: Record<Counterparty, string> = {
  dso: "Netzbetreiber",
  supplier: "Lieferant",
  meter_operator: "Messstellenbetreiber",
};

export interface BuildPersonalizationResponseArgs {
  counterparty: Counterparty;
  /** The clerk persona identity, e.g. "Helga, 54, Sachbearbeiterin". */
  identity: string;
  /** This leg's seeded answer key. */
  ground: { reveals: string; requires?: string };
}

export interface PersonalizationResponse {
  dynamic_variables: Record<string, string>;
  overrides: {
    agent: {
      prompt: { prompt: string };
      first_message: string;
    };
  };
}

export function buildPersonalizationResponse(
  args: BuildPersonalizationResponseArgs,
): PersonalizationResponse {
  const { counterparty, identity, ground } = args;

  const prompt = clerkSystemPrompt({
    counterparty,
    identity,
    reveals: ground.reveals,
    requires: ground.requires,
  });

  const label = COUNTERPARTY_LABEL_DE[counterparty];
  const firstMessage = `${label}, guten Tag, was kann ich für Sie tun?`;

  return {
    dynamic_variables: {
      counterparty_type: counterparty,
      counterparty_label: label,
      clerk_identity: identity,
    },
    overrides: {
      agent: {
        prompt: { prompt },
        first_message: firstMessage,
      },
    },
  };
}
