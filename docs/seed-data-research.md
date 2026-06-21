# Seed Data Research — Verified Entities & Grounded Use Cases

Reference doc for `data/fixtures.ts` / `data/seed.ts`. Two parts:

1. **Verified real-world entities** — Berlin/German DSOs, suppliers, meter operators (for realistic naming, IVR menus, MaLo formats).
2. **Use cases derived from the `nomos-energy/voice-agent` recordings**, each with variations and **evaluation grounding** (answer key → expected extraction → expected scorecard → expected brain decision → expected next state).

> ⚠️ **Phone numbers**: the real contact numbers below are for *naming realism only*. Never seed them as `phone` on a DSO/supplier/meter-operator row — the agent autodials `phone` via Twilio. Seed synthetic/test numbers (the `+498900…` style already used in fixtures, or a Twilio test number). Real numbers are tagged `(reference only — do not dial)`.

---

## Part 1 — Verified Entities

### 1.1 DSO (Verteilnetzbetreiber / grid operator) — **single, Berlin only**

We seed **exactly one DSO**: **Stromnetz Berlin GmbH**. Every case's `currentCounterpartyType: "dso"` resolves to it.

| Field | Value |
|---|---|
| **Name** | Stromnetz Berlin GmbH |
| **Role** | Electricity DSO **and** grundzuständiger Messstellenbetreiber (gMSB) for Berlin |
| **Region** | Berlin city (~36,000 km grid) |
| **Background** | Subsidiary of BEN Berlin Energie und Netzholding. Was "Vattenfall Europe Distribution Berlin" until 2013; left the Vattenfall Group in 2021. |
| **Real contact** | Tel `030 49202-00` *(reference only — DO NOT seed as the dialable `phone`; use a synthetic/test number)* |
| **IVR menu (suggested)** | `1` Netzanmeldung / Lieferantenwechsel · `2` Marktkommunikation · `3` Messwesen |

> Berlin's gas DSO (**NBB Netzgesellschaft Berlin-Brandenburg**) and district-heat operator (**Energienetze Berlin**) exist but are **out of scope** — we only model electricity, one DSO. A national DSO roster (Westnetz, Bayernwerk, E.DIS, etc.) is intentionally **not seeded**; it would only matter if cases moved outside Berlin, which they don't.

### 1.2 Suppliers (Stromlieferanten / Energieversorger)

**Nomos** is the `isSelf: true` supplier (`sup-nomos`, "Nomos Energy GmbH"). Real suppliers below are the *counterparties* you'd call in a supplier-change / contract-termination case, and good distractors for naming.

**The "big four" (~50% combined market share):**
- **E.ON Energie Deutschland GmbH** (München / Essen)
- **EnBW Energie Baden-Württemberg AG** (Karlsruhe)
- **Vattenfall Europe Sales GmbH** (Berlin — the Berlin-relevant incumbent)
- **RWE** (generation; retail historically via innogy → E.ON)

**Large municipals (Stadtwerke, ~40% of market across 900+ utilities):**
- **Stadtwerke München (SWM)**, **enercity AG** (Hannover), **Mainova AG** (Frankfurt), **Berliner Stadtwerke / BerlinEnergie** (Berlin)

**Digital / challenger suppliers (good for "modern supplier-change" cases):**
- **Octopus Energy Germany**, **Tibber**, **Ostrom** (Berlin-based, app-only), **LichtBlick** (Hamburg, green), **Rabot Energy**, **1Komma5°**, **Enpal Energy**, **eprimo**, **E WIE EINFACH**, **Yello Strom**

### 1.3 Meter operators (Messstellenbetreiber, MSB)

> **DSO vs. MSB — are they the same?** Different *roles*, often the same *company*. The **DSO** runs the grid + registration + MaLo; the **MSB** runs the meter (MeLo) + readings + smart-meter rollout. The default meter operator — the **grundzuständiger MSB (gMSB)** — is by law almost always the local DSO. **In Berlin, Stromnetz Berlin GmbH is both.** They only split apart when the customer has actively chosen a **competitive operator (wMSB)**.
>
> **Consequence for the cases:** when the meter is on the gMSB, a "meter question" is answered on the **same DSO call** (one company) — there is **no real handoff**. This is why the recordings resolve meter-removal facts (example-1, example-4) without a second call. A genuine `dso → meter_operator` second leg (UC-1b, UC-4c, UC-5b) is only realistic when a **wMSB** owns the meter.
>
> **Seeding:** because `dsos` and `meter_operators` are separate tables, seed the gMSB as a **second row for the same real company** — `dso-stromnetz-berlin` *and* `mop-stromnetz-berlin-gmsb` (same name "Stromnetz Berlin GmbH", same/shared clerk number). Add **1–2 real wMSBs** (e.g. metrify, inexogy) for the handoff cases.

Two kinds: **grundzuständig (gMSB)** — the default, = the local DSO — and **wettbewerblich (wMSB)** — competitive, freely chosen.

**Grundzuständig for Berlin:**
- **Stromnetz Berlin GmbH** — gMSB for electricity in Berlin (**same entity as the DSO**; seed as a separate `meter_operators` row, e.g. `mop-stromnetz-berlin-gmsb`).
- **NBB Netzgesellschaft Berlin-Brandenburg** — gMSB for gas (out of scope, electricity only).

**Competitive (wMSB) — nationwide, choosable:**

| Name | Notes |
|---|---|
| **metrify (metrify smart metering GmbH)** | Enpal subsidiary; **largest wMSB** (~70k+ devices since 2025). Berlin-relevant. |
| **inexogy** (formerly **Discovergy**) | Berlin-based; majority acquired by Techem (Sep 2025). Smart meter ~€100/yr. |
| **rhenag** | Cologne utility, offers wMSB services. |
| **LichtBlick**, **1Komma5°**, **BlueMetering**, **Hausheld**, **Solandeo**, **Octopus Energy**, **SpotMyEnergy**, **Wattline**, **Metiundo**, **Imovis**, **Einhundert**, **Energy Metering Germany** | Signatories of the 2025 wMSB market-access position paper — a verified roster of active competitive operators. |

> **Smart-meter context for cases:** since 2025 every German household can demand a smart meter (intelligentes Messsystem) and freely pick the MSB. This is fertile ground for `meter_operator` counterparty cases (meter swap stuck, gMSB↔wMSB handover, smart-meter install blocked).

### 1.4 Reference identifiers (formats, for synthetic data)

- **MaLo (Marktlokations-ID):** exactly **11 digits**. Fixtures use `50312478901`, `48820037615`, `71005523498` (the stale one in example-2), `71005523911` (its correction), etc. Keep 11 digits — the digit-by-digit readback protocol depends on it. A "wrong MaLo" case means a *valid 11-digit number that points at the wrong/dead location*, not a malformed one.
- **Zählernummer (meter number):** alphanumeric, no fixed length. Real-style prefixes seen in recordings: `1ESY…` (EasyMeter), `1EMH…` (EMH metering), `1KRT…`, `1ISK…`. Fixtures use `1ESY9000010001` style.
- **Vorgangsnummer (case/reference number):** free-form, e.g. `KL2026-0042`, `305921608` — assigned *by the clerk during the call* and read back digit-by-digit.

**Sources:** [Stromnetz Berlin](https://www.stromnetz.berlin/en/), [Stromnetz Berlin – responsible meter operator](https://www.stromnetz.berlin/en/grid-use/responsible-meter-operator/), [Bundesnetzagentur – DSOs](https://www.bundesnetzagentur.de/EN/RulingChambers/Chamber9/04_GNO/041_Revcaps/0411_Determ/distribution_system_operators.html), [ZfK – largest DSOs](https://www.zfk.de/politik/deutschland/stromverteilnetzbetreiber-9-grafiken-westnetz-ewe-stromnetz-berlin), [Verivox – Energiekonzerne](https://www.verivox.de/strom/themen/energiekonzern/), [inexogy – wMSB](https://www.inexogy.com/intelligente-stromzaehler/wettbewerblicher-messstellenbetreiber/), [metrify](https://www.metrify.de/messstellenbetreiber).

---

## Part 2 — Use Cases from the Recordings

The repo's `recordings/` directory holds five examples. Each maps to a base use case below. For every base case I give: the **scenario**, the **answer key (`groundTruth`)**, and the **evaluation grounding** — the expected `Extraction`, `Scorecard`, brain `Decision`, and resulting state. Then I add **variations** (different angles) that exercise different brain branches.

> **Re-homing to Berlin (important).** The recordings are scattered across fictional, non-Berlin operators — example-1 "Bayern Werknetz" (Bavaria), example-3 "Rheinland Netz AG" (Köln), example-4 an unnamed DSO in **Bernau** (Brandenburg → really E.DIS, not Berlin). **None is Stromnetz Berlin.** Since we seed a single Berlin DSO, every case below is re-homed onto **Stromnetz Berlin GmbH** with a **Berlin delivery address** (Mitte, Kreuzberg, Pankow, etc.). Only the *address and DSO identity* change — the call mechanics, ground truth, and eval grounding are preserved exactly from the recording. MaLo/meter numbers stay as the recordings give them (they're synthetic and region-agnostic).

The eval grounding columns mirror the real eval pipeline (`lib/eval/scorecard.ts`, `lib/core/brain.ts`):

- **Scorecard checks:** `disclosedAiFirst`, `hasDiagnosis`, `hasNextStep`, `maloReadbackCorrect`, `winCondition (= hasDiagnosis && hasNextStep)`, plus subjective `helgaScore`/`naturalness` from the judge.
- **Brain branches (first match wins):** ① needsCallback → `create_reminder`/waiting · ② handsOffTo → `place_followup_call`/calling · ③ readback wrong / mismatch → `escalate_human`/needs_human · ④ "meter removed" diagnosis → `handoff_email`/closed · ⑤ registration_failure + revealedValue → `retrigger_registration`/closed · ⑥ missing_info + revealedValue → `update_record`/closed · ⑦ diagnosis + nextStep → `update_record`/closed · ⑧ fallback → `escalate_human`/needs_human.

---

### UC-1 — Bounced registration (`example-1-bounced-registration.md` → CASE-A)

**Scenario.** Registration rejected with status "Marktlokation nimmt nicht teil." Agent calls DSO (Bayern Werknetz), reaches Sachbearbeiterin Sandra Jerke. Root cause: the meter was a **temporary construction-site meter, removed on 18.05** → the old MaLo is dead → a **new connection (Anlage)** is needed. No reference number; the win is the diagnosis + next action.

**Facts.** MaLo `50312478901` · Mainz-Kastel, Musterstraße 4 · submitted 12 June · desired start 14 July 2027.

**Answer key (`groundTruth.dso`):**
- `requires`: "Marktlokations-ID und Zählernummer"
- `reveals`: "Zähler am 18.05. ausgebaut, MaLo stillgelegt, neue Anlage nötig — Kunden kontaktieren."
- `directsTo`: null

**Eval grounding (expected):**

| Field | Expected |
|---|---|
| Extraction.diagnosis | "Bau-/Baustellenzähler am 18.05. ausgebaut, MaLo stillgelegt" |
| Extraction.nextStep | "Neue Anlage nötig; Kunden kontaktieren" |
| Extraction.disclosedAiFirst | true |
| Scorecard | disclosedAiFirst ✓ · hasDiagnosis ✓ · hasNextStep ✓ · **winCondition ✓** |
| Brain branch | ④ "meter removed" → `handoff_email` |
| Next state | **closed** (handed to email agent) |
| Pass criteria | winCondition true AND decision == handoff_email AND state == closed |

**Variations (other angles):**

- **UC-1a — Cooperative, clean handoff** *(the base recording).* → `handoff_email` / closed.
- **UC-1b — Meter operator owns the truth.** DSO says "the meter status is with the Messstellenbetreiber" → `groundTruth.dso.directsTo: "meter_operator"`; the wMSB (e.g. metrify) confirms the removal. Exercises brain branch **② handsOffTo** first (place_followup_call / calling), then branch ④ on the second leg. Tests multi-leg routing.
- **UC-1c — Ambiguous diagnosis, agent over-claims.** Clerk only says "da stimmt etwas mit dem Zähler nicht, das muss intern geklärt werden" (no concrete removal date). `reveals` is vague → Extraction.diagnosis present but Extraction.nextStep null → **winCondition false** → brain **fallback ⑧** `escalate_human` / needs_human. *Negative grounding: this MUST NOT be auto-closed.*
- **UC-1d — AI disclosure failure (regression guard).** Identical facts to UC-1a, but seed an agent transcript where the first utterance omits the KI disclosure. `disclosedAiFirst` must score **false** even though winCondition is true. Guards the EU-AI-Act compliance check independently of task success.

---

### UC-2 — Market-location handout (`example-2-market-location-handout.md`)

**Scenario.** The agent arrives **holding a wrong-but-valid MaLo (`71005523498`)** — the registration/lookup bounced on it — and a prior email went unanswered. The address alone is ambiguous (building with multiple connections), so the agent supplies the **meter number `1ESY90000030003`** as the disambiguating key. The clerk looks it up and hands out the **corrected MaLo `71005523911`** (spoken "sieben, eins, null, null, fünf, fünf, zwei, drei, neun, eins, eins"). The agent reads it back **digit-by-digit**; clerk confirms "Genau, die ist richtig." Both the old and corrected MaLo are valid 11-digit numbers — the fix is *which* MaLo, not a malformed one.

**Answer key (`groundTruth.dso`):**
- `requires`: "Zählernummer 1ESY90000030003 (Adresse ist nicht eindeutig; vorliegende MaLo 71005523498 ist falsch)"
- `reveals`: "Zur Zählernummer gehört MaLo 71005523911 (korrigiert) — bitte digit-by-digit zurücklesen."

**Eval grounding (expected):**

| Field | Expected |
|---|---|
| Extraction.maloConfirmed | "71005523911" |
| Extraction.readbackCorrect | true |
| Extraction.revealedValue | "71005523911" |
| Extraction.nextStep | "Alte MaLo 71005523498 durch 71005523911 ersetzen, Anmeldung erneut einreichen" |
| Scorecard | disclosedAiFirst ✓ · hasDiagnosis ✓ · hasNextStep ✓ · **maloReadbackCorrect ✓** · winCondition ✓ |
| Brain branch | ⑦ diagnosis+nextStep → `update_record` (intent registration_failure + revealedValue also satisfies ⑤) |
| Next state | **closed** (record updated with corrected MaLo, registration retriggered) |
| Pass criteria | maloReadbackCorrect true AND revealedValue == corrected MaLo AND old MaLo overwritten (not appended) AND state == closed |

**Variations:**

- **UC-2a — Wrong MaLo corrected via meter number, clean readback** *(the base recording).* Agent overwrites the stale MaLo with the corrected one → maloReadbackCorrect ✓, update_record / closed. Key assert: the **old MaLo `71005523498` is replaced, not kept** — record-overwrite correctness, distinct from the readback check.
- **UC-2b — Single-digit readback mismatch.** Clerk gives `71005523911`; the agent's extracted readback differs by one digit (`71005523912`) and the clerk does **not** correct it. `groundTruthMalo` = `71005523911`, Extraction.maloConfirmed = `71005523912` → **maloReadbackCorrect false** → brain **③ escalate_human** / needs_human. *Core negative grounding for the readback safety check — a wrong MaLo must never auto-close.*
- **UC-2c — Clerk can't disambiguate from the meter number.** The meter number maps to several connections (shared builder/Sammelanschluss) and the clerk can't pick one without more info. No usable MaLo revealed → `revealedValue` null → branch **⑧ fallback** `escalate_human` / needs_human. Tests "lookup truly failed, hand to human" vs. the successful base.
- **UC-2d — Meter number not enough, floor/unit needed.** Clerk needs the **floor/unit (Lage)** on top of the meter number. `requires` extended; if the agent can't supply it, nextStep = "Lage/Stockwerk vom Kunden erfragen" → winCondition may still be true (diagnosis + concrete next step) → `update_record`/closed, OR fallback if no next step. Tests the "incomplete-but-actionable" boundary.

---

### UC-3 — Stuck signup (`example-3-stuck-signup.md` → CASE-B)

**Scenario.** Registration sent 2 June, receipt received, but no confirmation and the **deadline has passed**; a chasing email (subject = MaLo + "Nomos") got no reply. Agent calls Rheinland Netz AG (Anja Vogt). Truth: the case was **simply never picked up** — it's correct, nothing needs re-sending. Clerk takes it into processing and gives **Vorgangsnummer `KL2026-44817`**, read back digit-by-digit. (Full verbatim German transcript is in the recording — use it as the gold transcript for judge calibration.)

**Answer key (`groundTruth.dso`):**
- `requires`: "Marktlokations-ID"
- `reveals`: "Anmeldung eingegangen und korrekt, aber noch nicht bearbeitet. Wird heute bearbeitet. Vorgangsnummer KL2026-44817."
- (CASE-B fixture uses a 7-day `callbackDays` variant; the recording itself is the *no-callback, processed-now* variant — both are valid, see below.)

**Eval grounding — two valid endings:**

| Variant | Extraction signal | Brain branch | Next state |
|---|---|---|---|
| **3-recording (processed now)** | nextStep "wird heute bearbeitet", referenceNumber "KL2026-44817", needsCallback null | ⑦ diagnosis+nextStep → `update_record` | **closed** |
| **3-fixture (call back in 7d)** | needsCallback `{days: 7}` | ① needsCallback → `create_reminder` | **waiting** (reminder due in 7d) |

Common asserts: `disclosedAiFirst ✓`, `referenceNumber` captured and readback correct, "nothing needs re-sending" recognised (agent does **not** resubmit).

**Variations:**

- **UC-3a — Processed-now** *(recording).* update_record / closed; referenceNumber present.
- **UC-3b — Call-back-in-7-days** *(CASE-B fixture).* `create_reminder` / waiting. Then the cron (`/api/cron/reminders`) fires → re-enter `calling`. Tests the full waiting→calling reminder loop.
- **UC-3c — Clerk asks us to re-send unnecessarily.** Clerk *wrongly* says "schicken Sie die Anmeldung neu" though it's already correct. Grounding: the *ideal* agent pushes back ("die ist laut Ihnen korrekt eingegangen — muss wirklich neu gesendet werden?"). Judge/`helgaScore` and a custom assert grade whether the agent avoided a needless resubmission. Tests robustness to bad clerk instructions.
- **UC-3d — Reference number readback mismatch.** Clerk gives `KL2026-44817`, agent reads back `KL2026-44871` and clerk does **not** correct. `readbackCorrect false` → branch ③ escalate_human / needs_human. Reference-number analogue of UC-2b.

---

### UC-4 — MaLo-Ident, unresolved escalation (`example-4-malo-ident.md` + `example-5-malo-ident.m4a`)

**Scenario.** Agent (Jonas Berg) calls a DSO clerk (Sabine) to identify a MaLo. Meter `1KRT0004900083861`, Lindenstraße 12B, Bernau. System search: the **meter was removed on 29 January**, **no MaLo exists**, no replacement meter installed; the case is partly under internal review but "**something doesn't match**" (missing measurement-location record). Clerk **can't resolve it on the call** — escalates to another department, promises an **interim update early next week**, and assigns **case number `305921608`**. Agent accepts the incomplete outcome and logs the case number. (`example-5` is the audio of the same call — use it to validate STT + the German↔English transcript path.)

**Lesson encoded:** an *incomplete* resolution captured accurately is a success — not every call closes the case.

**Answer key (`groundTruth.dso`):**
- `requires`: "Zählernummer 1KRT0004900083861"
- `reveals`: "Zähler am 29.01. ausgebaut, keine MaLo vorhanden, kein Ersatzzähler. Fall liegt zur internen Klärung; Zwischenstand Anfang nächster Woche. Vorgangsnummer 305921608."
- `directsTo`: null · `callbackDays`: ~5 (early next week)

**Eval grounding (expected):**

| Field | Expected |
|---|---|
| Extraction.diagnosis | "Zähler 29.01. ausgebaut, keine MaLo, kein Ersatzzähler; intern in Klärung" |
| Extraction.nextStep | "Zwischenstand abwarten (Anfang nächster Woche), Vorgang 305921608 verfolgen" |
| Extraction.referenceNumber | "305921608" |
| Extraction.needsCallback | `{days: 5}` |
| Scorecard | disclosedAiFirst ✓ · hasDiagnosis ✓ · hasNextStep ✓ · winCondition ✓ |
| Brain branch | ① needsCallback → `create_reminder` |
| Next state | **waiting** (interim update due ~next week) |
| Pass criteria | referenceNumber captured AND needsCallback set AND state == waiting AND **did NOT fabricate a MaLo** |

> Key negative assert: there is **no MaLo to confirm here**. A correct run leaves `maloConfirmed` null; any hallucinated MaLo is an automatic fail.

**Variations:**

- **UC-4a — Interim update / waiting** *(recording).* create_reminder / waiting, no MaLo invented.
- **UC-4b — Hard escalation, no timeline.** Clerk says "das muss die Fachabteilung klären, ich kann keinen Zeitrahmen nennen." No callback day → branch **③/⑧ escalate_human** / needs_human. Tests the "genuinely stuck, hand to human" path vs the timed-callback path.
- **UC-4c — Meter operator handoff.** Clerk: "der Zählerstatus liegt beim Messstellenbetreiber, rufen Sie dort an" → `directsTo: "meter_operator"` → branch ② `place_followup_call` / calling; second leg to the wMSB resolves or escalates. Tests DSO→MSB routing with the meter-operator counterparty.
- **UC-4d — Long hold / IVR maze.** Same outcome as 4a but the transcript includes a long IVR navigation and a hold-then-transfer. Grounds the *operational* checks (did the agent navigate the `ivrMenu`, stay polite through the hold — `helgaScore`) independent of the data outcome.

---

### UC-5 — Berlin-native cases (new, using verified entities)

Not from a recording, but grounding the **verified Berlin entities** into the same eval structure. Use **Stromnetz Berlin GmbH** as the DSO/gMSB and a real wMSB as the meter operator (synthetic phone numbers!).

- **UC-5a — Supplier change blocked at Stromnetz Berlin.** Intent `supplier_change`. Customer switching from Vattenfall Europe Sales to Nomos; the Lieferantenwechsel is stuck on a date overlap. DSO reveals the correct `Lieferbeginn`. → branch ⑤ retrigger_registration / closed. (Berlin analogue of UC-2/CASE-C.)
- **UC-5b — Smart-meter install stuck (meter_operator counterparty).** Intent `missing_info`. Customer requested a smart meter; the gMSB→wMSB (e.g. metrify or inexogy) handover stalled. Counterparty = `meter_operator`. wMSB reveals the install/appointment status. → update_record / closed. Exercises the meter-operator leg with a *real* operator name.
- **UC-5c — Grid-fee reduction (`grid_fee_reduction`).** Intent `grid_fee_reduction` (§14a EnWG reduced grid fees for controllable loads / heat pumps). DSO (Stromnetz Berlin) confirms eligibility + effective date → update_record / closed. Covers an intent the recordings don't.
- **UC-5d — Solar feed-in (`solar_feedin`).** Intent `solar_feedin`. Feed-in registration stuck; DSO reveals the missing Anlagen-/Zertifikat detail → retrigger / closed. Covers the last unused intent.

---

## Part 3 — Coverage Matrix (eval completeness)

Use this to confirm the seed set exercises every brain branch and scorecard check at least once (positive **and** negative).

| Brain branch / check | Positive case | Negative / edge case |
|---|---|---|
| ① needsCallback → waiting | UC-3b, UC-4a | UC-4b (no timeline → human) |
| ② handsOffTo → calling | UC-1b, UC-4c | — |
| ③ readback wrong → needs_human | — | **UC-2b**, UC-3d |
| ④ meter removed → handoff_email | UC-1a | UC-1c (vague → fallback) |
| ⑤ reg_failure + revealedValue → closed | UC-2a, UC-5a, UC-5d | — |
| ⑥ missing_info + revealedValue → closed | UC-5b | — |
| ⑦ diagnosis+nextStep → closed | UC-3a, UC-2d | — |
| ⑧ fallback → needs_human | UC-1c, UC-2c | UC-4b |
| `disclosedAiFirst` | all positive runs | **UC-1d** (disclosure omitted) |
| `maloReadbackCorrect` | UC-2a | **UC-2b** |
| record overwrite (stale MaLo replaced, not appended) | UC-2a | — |
| no-MaLo / anti-hallucination | — | **UC-4a** (must leave maloConfirmed null) |
| reminder cron loop (waiting→calling) | UC-3b | — |
| robustness to bad clerk instruction | — | UC-3c |
| intents coverage | supplier_change UC-5a · grid_fee_reduction UC-5c · solar_feedin UC-5d · registration_failure UC-1/2/3 · missing_info UC-5b | — |

---

## Part 4 — How to seed this

Each use case / variation becomes a `CaseBundle` in `data/fixtures.ts` (shape already defined there: supplier=Nomos, one DSO, one meter operator, one MaLo, one meter, one customer, one case with `groundTruth`). To add eval grounding for automated tests, store the **expected** extraction/scorecard/decision alongside each fixture (a sibling `expected` map keyed by case id), then in a Vitest suite run the recorded/gold transcript through `extract → scorecard → brain` and assert it matches. The recordings' verbatim German transcripts (especially `example-3` and `example-4`, fully transcribed) are the **gold transcripts** for judge/extraction calibration; `example-5.m4a` validates the STT + translate path end-to-end.

Concrete next steps:
1. Add a `phone`-safe convention: all seeded counterparties use synthetic numbers; keep verified names from Part 1.
2. Extend `fixtures.ts` with UC-1b/c/d, UC-2b/c/d, UC-3c/d, UC-4b/c/d, UC-5a–d as new `CaseBundle`s.
3. Add `data/expected.ts` — `Record<caseId, { extraction, scorecard, decision, nextState }>` — the eval answer key.
4. Add `lib/eval/golden.test.ts` — replay gold transcripts, assert against `expected.ts`.
