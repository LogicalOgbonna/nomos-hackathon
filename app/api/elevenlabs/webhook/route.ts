import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { eq, or } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { calls, cases, customers } from "@/lib/db/schema";
import type { CallRow } from "@/lib/db/cases";
import { applyDecision, startCaseCall } from "@/lib/db/cases";
import { getConversation } from "@/lib/voice/elevenlabs";
import { extractFromTranscript } from "@/lib/eval/extract";
import { translate } from "@/lib/eval/translate";
import { score } from "@/lib/eval/scorecard";
import { judge } from "@/lib/eval/judge";
import { decide } from "@/lib/core/brain";
import {
  TranscriptTurnSchema,
  type Extraction,
  type Scorecard,
  type Transcript,
} from "@/lib/types";

// ---------------------------------------------------------------------------
// U6 — ElevenLabs post-call webhook (fires when a call ENDS).
//
// Flow (spec §7 brain loop, §9 auto-eval):
//   1. Find the Call row by elevenlabsConversationId or twilioCallSid.
//   2. Get the German transcript (from body, else getConversation()).
//   3. Translate, extract, score + judge → Scorecard; store on the call row;
//      mark the call completed.
//   4. decide() → applyDecision() (writes Action, mutates DB, transitions).
//   5. If decision.nextState === 'calling' (a follow-up), dial the next desk.
//
// Each network step (translate/extract/judge/getConversation) is guarded so a
// missing OPENAI/ELEVENLABS key degrades gracefully (log + continue) instead of
// 500. We always return 200 unless the request body itself is unparseable.
// ---------------------------------------------------------------------------

// ElevenLabs signs post-call webhooks with HMAC-SHA256 over `${t}.${body}`,
// delivered as `ElevenLabs-Signature: t=<unix>,v0=<hex>`. We validate when a
// secret is configured; otherwise we accept (dev/demo).
function verifySignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.ELEVENLABS_WEBHOOK_SECRET;
  if (!secret) return true; // not configured → accept (demo mode)
  if (!header) return false;

  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const idx = p.indexOf("=");
      return [p.slice(0, idx).trim(), p.slice(idx + 1).trim()];
    }),
  );
  const t = parts["t"];
  const v0 = parts["v0"];
  if (!t || !v0) return false;

  const expected = createHmac("sha256", secret)
    .update(`${t}.${rawBody}`)
    .digest("hex");

  try {
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(v0, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Best-effort: deep-search an unknown payload for a transcript-like array. */
function normalizeTranscript(payload: unknown): Transcript | null {
  if (!payload || typeof payload !== "object") return null;

  // Candidate locations for the turn array across webhook/conversation shapes.
  const obj = payload as Record<string, unknown>;
  const data = (obj.data ?? obj) as Record<string, unknown>;
  const candidates: unknown[] = [
    obj.transcript,
    data.transcript,
    (data.analysis as Record<string, unknown> | undefined)?.transcript,
  ];

  for (const c of candidates) {
    const turns = toTurns(c);
    if (turns && turns.length > 0) return turns;
  }
  return null;
}

function toTurns(raw: unknown): Transcript | null {
  if (!Array.isArray(raw)) return null;
  const out: Transcript = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;

    // role can be: 'agent'|'clerk' (already normalized) or ElevenLabs
    // 'agent'|'user' (user == the called clerk). text can be `text`/`message`.
    const rawRole = String(r.role ?? r.speaker ?? "").toLowerCase();
    const role: "agent" | "clerk" = rawRole === "agent" ? "agent" : "clerk";
    const text =
      typeof r.text === "string"
        ? r.text
        : typeof r.message === "string"
          ? r.message
          : "";
    if (text.trim().length === 0) continue;

    const parsed = TranscriptTurnSchema.safeParse({ role, text });
    if (parsed.success) out.push(parsed.data);
  }
  return out.length > 0 ? out : null;
}

function extractRecordingUrl(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const obj = payload as Record<string, unknown>;
  const data = (obj.data ?? obj) as Record<string, unknown>;
  const url =
    obj.recording_url ?? data.recording_url ?? obj.audio_url ?? data.audio_url;
  return typeof url === "string" ? url : null;
}

export async function POST(req: Request) {
  let raw = "";
  try {
    raw = await req.text();
  } catch {
    return NextResponse.json({ error: "unreadable body" }, { status: 400 });
  }

  const sigHeader =
    req.headers.get("elevenlabs-signature") ??
    req.headers.get("ElevenLabs-Signature");
  if (!verifySignature(raw, sigHeader)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let body: Record<string, unknown> = {};
  try {
    body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  try {
    const data = (body.data ?? body) as Record<string, unknown>;

    const conversationId =
      (body.conversation_id as string | undefined) ??
      (data.conversation_id as string | undefined) ??
      null;
    const callSid =
      (body.call_sid as string | undefined) ??
      (data.call_sid as string | undefined) ??
      ((data.metadata as Record<string, unknown> | undefined)
        ?.call_sid as string | undefined) ??
      null;

    if (!conversationId && !callSid) {
      console.warn("[elevenlabs/webhook] no conversation_id or call_sid in body");
      return NextResponse.json({ ok: true, note: "no correlation id" });
    }

    // 1. Find the Call row.
    const conditions = [];
    if (conversationId)
      conditions.push(eq(calls.elevenlabsConversationId, conversationId));
    if (callSid) conditions.push(eq(calls.twilioCallSid, callSid));

    const rows = (await db
      .select()
      .from(calls)
      .where(conditions.length === 1 ? conditions[0] : or(...conditions))
      .limit(1)) as CallRow[];

    const call = rows[0];
    if (!call) {
      console.warn(
        `[elevenlabs/webhook] no call row for conversation=${conversationId} sid=${callSid}`,
      );
      return NextResponse.json({ ok: true, note: "call not found" });
    }

    // 2. German transcript — from body, else fetch the conversation.
    let transcriptDe = normalizeTranscript(body);
    if (!transcriptDe && conversationId) {
      try {
        const conv = await getConversation(conversationId);
        transcriptDe = normalizeTranscript(conv);
      } catch (err) {
        console.warn(
          `[elevenlabs/webhook] getConversation failed: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }

    const recordingUrl = extractRecordingUrl(body);

    // 3. Translate / extract / score / judge — each guarded.
    let transcriptEn: Transcript | null = null;
    let extraction: Extraction | null = null;
    let scorecard: Scorecard | null = null;

    if (transcriptDe && transcriptDe.length > 0) {
      const [enRes, exRes] = await Promise.allSettled([
        translate(transcriptDe),
        extractFromTranscript(transcriptDe),
      ]);

      if (enRes.status === "fulfilled") transcriptEn = enRes.value;
      else
        console.warn(
          `[elevenlabs/webhook] translate failed: ${
            enRes.reason instanceof Error ? enRes.reason.message : String(enRes.reason)
          }`,
        );

      if (exRes.status === "fulfilled") {
        extraction = exRes.value;
      } else {
        console.warn(
          `[elevenlabs/webhook] extract failed: ${
            exRes.reason instanceof Error ? exRes.reason.message : String(exRes.reason)
          }`,
        );
      }

      // Ground-truth MaLo = the case customer's MaLo (for read-back check).
      let groundTruthMalo: string | undefined;
      try {
        const custRows = (await db
          .select({ maloId: customers.maloId })
          .from(customers)
          .innerJoin(cases, eq(cases.customerId, customers.id))
          .where(eq(cases.id, call.caseId))
          .limit(1)) as Array<{ maloId: string }>;
        groundTruthMalo = custRows[0]?.maloId || undefined;
      } catch {
        // non-fatal
      }

      if (extraction) {
        const objective = score({ extraction, groundTruthMalo });
        const merged: Scorecard = { ...objective };
        try {
          const j = await judge(transcriptDe);
          merged.helgaScore = j.helgaScore;
          merged.judgeNotes = j.notes;
        } catch (err) {
          console.warn(
            `[elevenlabs/webhook] judge failed: ${
              err instanceof Error ? err.message : String(err)
            }`,
          );
        }
        scorecard = merged;
      }
    } else {
      console.warn("[elevenlabs/webhook] no transcript available; partial data");
    }

    // Persist everything on the call row + mark completed.
    await db
      .update(calls)
      .set({
        transcriptDe: transcriptDe ?? call.transcriptDe ?? null,
        transcriptEn: transcriptEn ?? call.transcriptEn ?? null,
        extraction: extraction ?? call.extraction ?? null,
        scorecard: scorecard ?? call.scorecard ?? null,
        recordingUrl: recordingUrl ?? call.recordingUrl ?? null,
        status: "completed",
        endedAt: new Date(),
      })
      .where(eq(calls.id, call.id));

    // 4. Brain → apply decision. Only if we actually extracted something.
    if (!extraction) {
      console.warn(
        "[elevenlabs/webhook] no extraction — skipping brain decision (call stored)",
      );
      return NextResponse.json({ ok: true, callId: call.id, decided: false });
    }

    const caseRows = (await db
      .select({ intent: cases.intent })
      .from(cases)
      .where(eq(cases.id, call.caseId))
      .limit(1)) as Array<{ intent: string }>;
    const intent = caseRows[0]?.intent ?? "";

    const decision = decide({
      intent,
      counterparty: call.counterpartyType,
      extraction,
    });

    await applyDecision(call.caseId, decision, call.id);

    // 5. Follow-up call → dial the next counterparty.
    if (decision.nextState === "calling") {
      try {
        await startCaseCall(call.caseId);
      } catch (err) {
        console.error(
          `[elevenlabs/webhook] startCaseCall (follow-up) failed: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }

    return NextResponse.json({
      ok: true,
      callId: call.id,
      decided: true,
      actionType: decision.actionType,
      nextState: decision.nextState,
    });
  } catch (err) {
    // Catastrophic only — log and still return 200 so ElevenLabs doesn't retry-storm.
    console.error(
      `[elevenlabs/webhook] unhandled error: ${
        err instanceof Error ? err.stack ?? err.message : String(err)
      }`,
    );
    return NextResponse.json({ ok: false, error: "internal error" });
  }
}
