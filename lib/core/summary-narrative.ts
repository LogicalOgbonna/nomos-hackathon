import OpenAI from "openai";

import type { CaseSummary } from "@/lib/types";
import { templateNarrative } from "./summary";

const MODEL = "gpt-4o-mini";

/**
 * Build the prompt that turns a structured CaseSummary into one readable
 * paragraph. Exported for inspection. The model only PHRASES the supplied
 * facts — it must not invent anything.
 */
export function buildNarrativePrompt(summary: CaseSummary): string {
  return `You write a one-paragraph English status summary for a back-office
operator and for an AI phone agent about to make a follow-up call on a German
energy-market case. Use ONLY the structured facts below — do not invent
identifiers, outcomes, or next steps. Be concise (2-4 sentences), concrete, and
neutral. Mention where the case stands, what has been learned, what is still
open, and the next action.

STRUCTURED SUMMARY (JSON):
${JSON.stringify(summary, null, 2)}

Return ONLY the paragraph text, no preamble, no JSON, no quotes.`;
}

/**
 * Layer 2 narrative. Turns the deterministic CaseSummary into prose via the
 * LLM, falling back to the pure `templateNarrative` whenever the model is
 * unavailable (no key, network/timeout, empty response) — the case flow must
 * never block or fail on this. Regenerated from the structured state each time,
 * so a bad sentence can never corrupt the underlying summary.
 */
export async function writeSummaryNarrative(summary: CaseSummary): Promise<string> {
  if (!process.env.OPENAI_API_KEY) {
    return templateNarrative(summary);
  }

  try {
    const client = new OpenAI();
    const completion = await client.chat.completions.create({
      model: MODEL,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "You summarise case status faithfully from structured facts. Never invent details. Reply with a single short paragraph.",
        },
        { role: "user", content: buildNarrativePrompt(summary) },
      ],
    });

    const text = completion.choices[0]?.message?.content?.trim();
    return text && text.length > 0 ? text : templateNarrative(summary);
  } catch (err) {
    console.warn(
      `[summary-narrative] LLM narrative failed, using template: ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
    return templateNarrative(summary);
  }
}
