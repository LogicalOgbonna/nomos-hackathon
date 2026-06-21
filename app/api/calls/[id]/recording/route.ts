import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { calls } from "@/lib/db/schema";
import type { CallRow } from "@/lib/db/cases";
import { getConversationAudio } from "@/lib/voice/elevenlabs";

// ---------------------------------------------------------------------------
// Streams a call's audio so it can be played in the browser. ElevenLabs Convai
// does not expose a public recording URL, so we proxy the authenticated
// conversation-audio endpoint here (keyed by the stored conversation id). If a
// recordingUrl was set by some other path, we redirect to it instead.
// ---------------------------------------------------------------------------

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const rows = (await db
      .select()
      .from(calls)
      .where(eq(calls.id, id))
      .limit(1)) as CallRow[];

    const call = rows[0];
    if (!call) {
      return NextResponse.json({ error: "Call not found" }, { status: 404 });
    }

    if (call.recordingUrl) {
      return NextResponse.redirect(call.recordingUrl);
    }

    if (!call.elevenlabsConversationId) {
      return NextResponse.json(
        { error: "No recording available for this call" },
        { status: 404 },
      );
    }

    const { body, contentType } = await getConversationAudio(
      call.elevenlabsConversationId,
    );

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(body.byteLength),
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load recording" },
      { status: 502 },
    );
  }
}
