import OpenAI from "openai";
import { z } from "zod";
import type { Transcript } from "@/lib/types";

const MODEL = "gpt-4o-mini";

export const JudgeResultSchema = z.object({
  helgaScore: z.number(),
  naturalness: z.number(),
  talkedOver: z.boolean(),
  notes: z.string(),
});
export type JudgeResult = z.infer<typeof JudgeResultSchema>;

/**
 * Builds the LLM-judge prompt (spec §9 subjective layer). Output is in ENGLISH
 * so a non-German-speaking operator can read it. Exported for inspection.
 */
export function buildJudgePrompt(transcriptDe: Transcript): string {
  const dialogue = transcriptDe
    .map((t) => `${t.role === "agent" ? "AGENT" : "CLERK"}: ${t.text}`)
    .join("\n");

  return `You are an English-speaking quality judge for a German energy-market
voice agent. The AGENT is our Nomos AI caller; the CLERK is a back-office clerk
("Helga, 54") at the counterparty. Judge the AGENT's side of the call.

Return a single JSON object with EXACTLY these fields:
{
  "helgaScore":   number,   // 0-10: warmth/politeness — would Helga be happy talking to this agent?
  "naturalness":  number,   // 0-10: how natural and fluent the agent's GERMAN sounds
  "talkedOver":   boolean,  // true if the agent talked over / interrupted the clerk
  "notes":        string    // a few sentences of English feedback on warmth, register, pacing
}

Rules:
- "notes" MUST be in English.
- Scores are 0-10 (10 = excellent).
- Output ONLY the JSON object.

TRANSCRIPT (German):
${dialogue}`;
}

/**
 * Subjective LLM judge for a call (spec §9): warmth ("Helga score"), German
 * naturalness, whether the agent talked over the clerk, plus English notes.
 *
 * Requires OPENAI_API_KEY — throws a clear Error otherwise.
 */
export async function judge(transcriptDe: Transcript): Promise<JudgeResult> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("judge: OPENAI_API_KEY is not set — cannot call OpenAI.");
  }

  const client = new OpenAI();
  const prompt = buildJudgePrompt(transcriptDe);

  const completion = await client.chat.completions.create({
    model: MODEL,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You are a strict but fair English-speaking judge of German voice-agent calls. Respond with a single JSON object only.",
      },
      { role: "user", content: prompt },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("judge: OpenAI returned an empty response.");
  }

  return JudgeResultSchema.parse(JSON.parse(raw));
}
