# Voice Agent — Nomos Hackathon

An AI voice agent that makes German energy-market **clearing calls** and clears the case on its own.

## What it does

When an automated message bounces or a grid operator never replies, the case falls off the automated
rails and onto a phone call. This agent makes that call:

1. Takes a structured case file.
2. Places the call (via Twilio) and navigates the phone menu.
3. Runs the whole German conversation with a clerk — no human steering.
4. Reads long numbers back one digit at a time to confirm them.
5. After hanging up, extracts the key facts as clean structured data, writes a short plain-language
   note, and triggers the right next action.

## Rules

- The agent **must say it is an AI** as its first words to a person (EU AI Act).
- It only ever uses the **made-up data** provided. Never real customer details.
- It only ever calls the **practice clerk** number, never a real grid operator.

## Stack

- **Flask** — backend and static frontend shell
- **ElevenLabs Conversational AI** — voice agent and Twilio outbound calls
- **Nomos-inspired UI** — Soehne font, stark borders, compact ticker, Nomos symbol

## Reference

Project brief and resources: https://github.com/nomos-energy/voice-agent

## Getting started

```bash
python3 -m pip install -r requirements.txt
cp .env.example .env
python3 app.py
```

Open http://127.0.0.1:5000.

The app runs in dry-run mode by default. It will prepare and log the ElevenLabs outbound-call request
without dialing anyone.

To place real calls, fill these values in `.env` and explicitly enable calls:

```bash
ELEVENLABS_API_KEY=...
ELEVENLABS_AGENT_ID=...
ELEVENLABS_AGENT_PHONE_NUMBER_ID=...
ELEVENLABS_CALLS_ENABLED=true
```

The ElevenLabs agent should allow the relevant client overrides if you want the app to pass a
case-specific first message and system prompt. Keep the agent's first sentence disclosure intact:
it must say it is an AI assistant calling for Nomos.

## App routes

- `GET /` — workbench UI
- `GET /api/cases` — demo stuck cases
- `POST /api/calls` — create an ElevenLabs outbound call or dry-run payload
- `GET /api/calls` — local call activity
- `GET /api/calls/<id>` — poll an ElevenLabs conversation when a conversation id exists
- `POST /api/webhooks/elevenlabs` — lightweight webhook receiver for post-call updates
