import OpenAI from "openai";
import {
  TranscriptTurnSchema,
  type Transcript,
  type TranscriptTurn,
} from "@/lib/types";
import { z } from "zod";

const MODEL = "gpt-4o-mini";

const TranslationResultSchema = z.object({
  turns: z.array(TranscriptTurnSchema),
});

/**
 * Builds the prompt that translates a German transcript to English per turn,
 * preserving the role of each turn. Exported for inspection/testing.
 */
export function buildTranslatePrompt(transcriptDe: Transcript): string {
  return `Translate the following German energy-market call transcript into
English, turn by turn. Preserve the order and the "role" of every turn exactly
("agent" or "clerk"). Translate ONLY the "text" of each turn; do not summarize,
merge, drop, or reorder turns.

Return a single JSON object of the form:
{ "turns": [ { "role": "agent" | "clerk", "text": "<english translation>" }, ... ] }

INPUT (German), as JSON:
${JSON.stringify(transcriptDe)}`;
}

/**
 * Translates a German transcript to English, one turn at a time, keeping the
 * same role values. Uses OpenAI gpt-4o-mini in JSON mode.
 *
 * Requires OPENAI_API_KEY — throws a clear Error otherwise.
 */
export async function translate(transcriptDe: Transcript): Promise<Transcript> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("translate: OPENAI_API_KEY is not set — cannot call OpenAI.");
  }

  const client = new OpenAI();
  const prompt = buildTranslatePrompt(transcriptDe);

  const completion = await client.chat.completions.create({
    model: MODEL,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You are a precise German→English translator for call transcripts. Respond with a single JSON object only.",
      },
      { role: "user", content: prompt },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("translate: OpenAI returned an empty response.");
  }

  const parsed = TranslationResultSchema.parse(JSON.parse(raw));
  const turns: TranscriptTurn[] = parsed.turns;
  return turns;
}
