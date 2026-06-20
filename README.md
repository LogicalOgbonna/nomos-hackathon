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

- **ElevenLabs** — voice / conversation
- **Twilio** — placing the phone call

## Reference

Project brief and resources: https://github.com/nomos-energy/voice-agent

## Getting started

_TBD — setup instructions as we build._
