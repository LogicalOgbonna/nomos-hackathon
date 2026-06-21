// ---------------------------------------------------------------------------
// U3 voice: ElevenLabs Conversational AI outbound-call client.
//
// We place an OUTBOUND call from the Nomos agent to a counterparty number;
// ElevenLabs handles STT/TTS/LLM and dials out via Twilio. Per-call we pass
// dynamic_variables + a system-prompt override and a first_message override.
//
// Network calls are guarded: unless ELEVENLABS_CALLS_ENABLED === "true" AND
// ELEVENLABS_API_KEY is set, startOutboundCall returns a dry-run with the
// composed payload and makes NO network call.
// ---------------------------------------------------------------------------

const OUTBOUND_CALL_URL =
  "https://api.elevenlabs.io/v1/convai/twilio/outbound-call";
const CONVERSATION_URL = "https://api.elevenlabs.io/v1/convai/conversations";

export interface StartOutboundCallArgs {
  toNumber: string;
  dynamicVariables: Record<string, string>;
  promptOverride: string;
  firstMessage: string;
}

export interface StartOutboundCallResult {
  conversationId: string | null;
  callSid: string | null;
  dryRun: boolean;
  payload: unknown;
}

/**
 * Builds the ElevenLabs outbound-call request body. Pure — used by both the
 * dry-run and live paths so the dry-run payload exactly mirrors what we'd POST.
 */
export function buildOutboundCallPayload(args: StartOutboundCallArgs) {
  return {
    agent_id: process.env.ELEVENLABS_NOMOS_AGENT_ID ?? "",
    agent_phone_number_id: process.env.ELEVENLABS_PHONE_NUMBER_ID ?? "",
    to_number: args.toNumber,
    conversation_initiation_client_data: {
      dynamic_variables: args.dynamicVariables,
      conversation_config_override: {
        agent: {
          first_message: args.firstMessage,
          prompt: { prompt: args.promptOverride },
        },
      },
    },
  };
}

export async function startOutboundCall(
  args: StartOutboundCallArgs,
): Promise<StartOutboundCallResult> {
  const payload = buildOutboundCallPayload(args);
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const enabled = process.env.ELEVENLABS_CALLS_ENABLED === "true";

  if (!enabled || !apiKey) {
    return { dryRun: true, payload, conversationId: null, callSid: null };
  }

  const res = await fetch(OUTBOUND_CALL_URL, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `ElevenLabs outbound-call failed: ${res.status} ${res.statusText} ${body}`,
    );
  }

  const data = (await res.json()) as {
    conversation_id?: string | null;
    callSid?: string | null;
    call_sid?: string | null;
  };

  return {
    dryRun: false,
    payload,
    conversationId: data.conversation_id ?? null,
    callSid: data.callSid ?? data.call_sid ?? null,
  };
}

/**
 * Fetch the recorded audio for a finished conversation. ElevenLabs Conversational
 * AI does NOT hand back a public recording URL in its post-call webhook — the
 * audio is served from this authenticated endpoint, keyed by conversation id.
 * Returns the raw bytes + content type so a route can stream them to the browser.
 */
export async function getConversationAudio(
  id: string,
): Promise<{ body: ArrayBuffer; contentType: string }> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY is not set");
  }

  const res = await fetch(
    `${CONVERSATION_URL}/${encodeURIComponent(id)}/audio`,
    { method: "GET", headers: { "xi-api-key": apiKey } },
  );

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `ElevenLabs getConversationAudio failed: ${res.status} ${res.statusText} ${body}`,
    );
  }

  return {
    body: await res.arrayBuffer(),
    contentType: res.headers.get("content-type") || "audio/mpeg",
  };
}

/** Fetch a finished conversation (transcript + analysis) by id. */
export async function getConversation(id: string): Promise<unknown> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY is not set");
  }

  const res = await fetch(`${CONVERSATION_URL}/${encodeURIComponent(id)}`, {
    method: "GET",
    headers: { "xi-api-key": apiKey },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `ElevenLabs getConversation failed: ${res.status} ${res.statusText} ${body}`,
    );
  }

  return res.json();
}
