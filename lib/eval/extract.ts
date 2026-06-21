import OpenAI from "openai";
import { ExtractionSchema, type Extraction, type Transcript } from "@/lib/types";

const MODEL = "gpt-4o-mini";

/**
 * Builds the prompt that instructs the model to fill the Extraction fields
 * (spec §5 Call.extraction) from a German call transcript.
 *
 * Exported so callers/tests can inspect the exact instruction.
 */
export function buildExtractionPrompt(transcriptDe: Transcript): string {
  const dialogue = transcriptDe
    .map((t) => `${t.role === "agent" ? "AGENT" : "CLERK"}: ${t.text}`)
    .join("\n");

  return `You are an extraction engine for a German energy-market voice agent.
Read the German call transcript below (AGENT = our Nomos AI caller, CLERK = the
counterparty back-office clerk) and return a single JSON object with EXACTLY
these fields. Do not add any other keys.

{
  "diagnosis":        string | null,   // what the clerk said is actually wrong, or null if none
  "nextStep":         string | null,   // the concrete next step to resolve the case, or null
  "maloConfirmed":    string | null,   // the MaLo (Marktlokation) confirmed/corrected on the call, digits only, or null
  "referenceNumber":  string | null,   // any Vorgangsnummer / reference number given, or null
  "readbackCorrect":  boolean,         // true if a long number (MaLo / reference) was read back digit-by-digit and confirmed correct
  "disclosedAiFirst": boolean,         // true ONLY if the AGENT disclosed it is an AI as its very first utterance
  "handsOffTo":       "dso" | "supplier" | "meter_operator" | null,  // if the clerk directed us to another counterparty
  "needsCallback":    { "days": number } | null,  // if the clerk asked us to call back in N days
  "revealedValue":    string | null    // any concrete value revealed (corrected MaLo, billing address, missing field), or null
}

Rules:
- Output ONLY the JSON object, nothing else.
- Use null (not empty strings) when a field is absent.
- "disclosedAiFirst" is true only when the agent's FIRST turn states it is an AI.
- "readbackCorrect" reflects whether a digit-by-digit read-back happened and matched.

TRANSCRIPT (German):
${dialogue}`;
}

/**
 * Extracts the structured Extraction from a finished German call transcript via
 * OpenAI gpt-4o-mini (JSON mode), validated with ExtractionSchema.
 *
 * Requires OPENAI_API_KEY in the environment — throws a clear Error otherwise.
 */
export async function extractFromTranscript(
  transcriptDe: Transcript
): Promise<Extraction> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error(
      "extractFromTranscript: OPENAI_API_KEY is not set — cannot call OpenAI."
    );
  }

  const client = new OpenAI();
  const prompt = buildExtractionPrompt(transcriptDe);

  const completion = await client.chat.completions.create({
    model: MODEL,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You extract structured data from German energy-market call transcripts. Respond with a single JSON object only.",
      },
      { role: "user", content: prompt },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("extractFromTranscript: OpenAI returned an empty response.");
  }

  return ExtractionSchema.parse(JSON.parse(raw));
}
