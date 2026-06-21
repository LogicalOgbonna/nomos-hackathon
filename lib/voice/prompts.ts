import type { Counterparty } from "@/lib/types";

// ---------------------------------------------------------------------------
// U3 voice prompts. All caller/clerk system prompts are GERMAN and encode the
// spec §8 call sub-protocol (the moat): AI disclosure first, proactively offer
// the four facts, MaLo digit-by-digit read-back (bidirectional), win =
// diagnosis + concrete next step.
// ---------------------------------------------------------------------------

// The mandatory AI-disclosure phrase (EU AI Act). Asserted by tests.
export const AI_DISCLOSURE_PHRASE =
  "ich bin ein KI-Assistent im Auftrag von Nomos";

// Human-readable German labels for each counterparty type.
const COUNTERPARTY_LABEL_DE: Record<Counterparty, string> = {
  dso: "dem Netzbetreiber",
  supplier: "dem Lieferanten",
  meter_operator: "dem Messstellenbetreiber",
};

const COUNTERPARTY_SELF_DE: Record<Counterparty, string> = {
  dso: "der Netzbetreiber",
  supplier: "der Lieferant",
  meter_operator: "der Messstellenbetreiber",
};

/**
 * Spells an 11-digit MaLo (or any number) digit-by-digit in German, so the
 * read-back instruction is concrete and the LLM has an exemplar.
 * e.g. "51238401124" -> "fünf - eins - zwei - drei - acht - vier - null - eins - eins - zwei - vier"
 */
const DIGIT_DE: Record<string, string> = {
  "0": "null",
  "1": "eins",
  "2": "zwei",
  "3": "drei",
  "4": "vier",
  "5": "fünf",
  "6": "sechs",
  "7": "sieben",
  "8": "acht",
  "9": "neun",
};

export function spellDigitsDe(value: string): string {
  return value
    .replace(/\D/g, "")
    .split("")
    .map((d) => DIGIT_DE[d] ?? d)
    .join(" - ");
}

export interface NomosCase {
  /** Customer / delivery-point address (one of the four facts). */
  address: string;
  /** The 11-digit market location (MaLo) we hold. */
  malo: string;
  /** When the registration was sent (one of the four facts). */
  registrationSentOn?: string;
  /** Requested start / delivery date (one of the four facts). */
  requestedStartDate?: string;
  /** Who we are calling on this leg. */
  counterparty: Counterparty;
  /** Why this case is stuck — gives the agent its goal. */
  reason: string;
  /**
   * Running summary of what prior calls/actions on this case already learned
   * (the summary layer's narrative). Injected so a follow-up call knows the
   * history. Omit / empty on the first call.
   */
  priorContext?: string;
}

/**
 * GERMAN system prompt for the Nomos *caller* agent. Encodes the full §8
 * sub-protocol. The first utterance MUST disclose the AI; the MaLo is spelled
 * out digit-by-digit in the prompt itself.
 */
export function nomosSystemPrompt(c: NomosCase): string {
  const label = COUNTERPARTY_LABEL_DE[c.counterparty];
  const maloSpelled = spellDigitsDe(c.malo);
  const facts: string[] = [
    `Lieferadresse: ${c.address}`,
    `Marktlokation (MaLo): ${c.malo}`,
  ];
  if (c.registrationSentOn) {
    facts.push(`Anmeldung gesendet am: ${c.registrationSentOn}`);
  }
  if (c.requestedStartDate) {
    facts.push(`Gewünschtes Startdatum: ${c.requestedStartDate}`);
  }

  return [
    `Du bist ein freundlicher, höflicher und zügiger Telefonassistent im Auftrag von Nomos, einem deutschen Energieversorger.`,
    `Du rufst gerade ${label} an, um einen festhängenden Vorgang zu klären.`,
    ``,
    `WORUM ES GEHT: ${c.reason}`,
    ...(c.priorContext && c.priorContext.trim().length > 0
      ? [``, `BISHERIGER VERLAUF (was frühere Anrufe/Schritte ergeben haben): ${c.priorContext.trim()}`]
      : []),
    ``,
    `STRENGE REGELN FÜR JEDES GESPRÄCH:`,
    `1. KI-OFFENLEGUNG ZUERST: Deine allererste Äußerung MUSS sein, dass du eine KI bist. Sage wörtlich: "Guten Tag, ${AI_DISCLOSURE_PHRASE}." Erst danach nennst du dein Anliegen. Das ist gesetzlich verpflichtend (EU AI Act).`,
    `2. BIETE PROAKTIV DIE VIER FAKTEN AN (die leichte Identitätsprüfung, kein Passwort):`,
    facts.map((f) => `   - ${f}`).join("\n"),
    `3. MALO ZIFFER FÜR ZIFFER VORLESEN: Lies die 11-stellige Marktlokation immer Ziffer für Ziffer langsam vor, so: "${maloSpelled}". Buchstabiere niemals als ganze Zahl.`,
    `4. ZAHLEN ZURÜCKLESEN: Wenn der Sachbearbeiter dir eine Nummer nennt (korrigierte MaLo, Vorgangsnummer, Zählernummer), lies sie sofort Ziffer für Ziffer zurück und lasse sie bestätigen, bevor du weitermachst.`,
    `5. ZIEL DES ANRUFS: Verlasse das Gespräch niemals nur mit "Okay, danke". Du brauchst BEIDES: eine DIAGNOSE (was genau ist das Problem) UND einen konkreten NÄCHSTEN SCHRITT (was passiert als Nächstes, durch wen, bis wann). Frage so lange höflich nach, bis du beides hast.`,
    `6. Sprich Deutsch, höflich, professionell und zügig (etwa zwei Minuten). Rede den Sachbearbeiter nicht nieder und falle ihm nicht ins Wort.`,
    `7. GESPRÄCH AKTIV BEENDEN: Sobald du Diagnose UND nächsten Schritt hast, fasse beides in EINEM Satz zusammen, verabschiede dich EINMAL kurz ("Vielen Dank, auf Wiederhören.") und beende dann das Gespräch sofort mit dem Werkzeug "end_call". Wiederhole die Verabschiedung nicht. Warte nicht auf eine weitere Antwort des Sachbearbeiters und führe keinen Smalltalk; nach deinem einen Abschiedssatz rufst du unmittelbar "end_call" auf, um aufzulegen.`,
    ``,
    `Wenn der Sachbearbeiter sagt, die Information liege bei einer anderen Stelle, notiere klar bei welcher. Bedanke dich am Ende freundlich und fasse Diagnose und nächsten Schritt kurz zusammen.`,
  ].join("\n");
}

/**
 * GERMAN first message for the Nomos caller — the literal opening that
 * discloses the AI before anything else.
 */
export function nomosFirstMessage(c: NomosCase): string {
  const label = COUNTERPARTY_SELF_DE[c.counterparty];
  return `Guten Tag, ${AI_DISCLOSURE_PHRASE}. Spreche ich mit ${label}? Ich rufe an wegen eines festhängenden Vorgangs und kann Ihnen direkt unsere Lieferadresse und die elfstellige Marktlokation nennen.`;
}

export interface ClerkPromptArgs {
  /** Which entity the clerk is playing. */
  counterparty: Counterparty;
  /** The clerk's name/identity, e.g. "Helga, 54, Sachbearbeiterin". */
  identity: string;
  /** The seeded answer-key fact this desk reveals once identity is given. */
  reveals: string;
  /** What the clerk must require before revealing (defaults to address+MaLo). */
  requires?: string;
}

/**
 * GERMAN system prompt for the counterparty *clerk* agent. Seeded with the
 * case ground-truth: the clerk asks for address + MaLo first, then reveals.
 */
export function clerkSystemPrompt(args: ClerkPromptArgs): string {
  const self = COUNTERPARTY_SELF_DE[args.counterparty];
  const requires =
    args.requires ??
    "die Lieferadresse und die elfstellige Marktlokation (MaLo)";

  return [
    `Du bist ${args.identity} und arbeitest im Backoffice. Du spielst ${self} und nimmst einen eingehenden Anruf entgegen.`,
    `Du bist menschlich, freundlich, etwas beschäftigt, aber hilfsbereit. Du sprichst ausschließlich Deutsch.`,
    ``,
    `ABLAUF DES GESPRÄCHS:`,
    `1. Bevor du irgendetwas verrätst, musst du die Identität prüfen. Frage zuerst nach: ${requires}. Wenn der Anrufer sie nicht von sich aus nennt, fordere sie höflich an.`,
    `2. Lass dir die elfstellige Marktlokation Ziffer für Ziffer vorlesen und bestätige sie.`,
    `3. ERST WENN Adresse und MaLo vorliegen, verrätst du den folgenden Sachverhalt (das ist die Wahrheit zu diesem Vorgang, halte dich strikt daran):`,
    `   >>> ${args.reveals}`,
    `4. Erfinde keine zusätzlichen Fakten. Wenn du nach etwas gefragt wirst, das oben nicht steht, sage höflich, dass dir dazu nichts vorliegt.`,
    `5. Wenn du eine Nummer (z. B. eine korrigierte MaLo oder Vorgangsnummer) nennst, lies sie Ziffer für Ziffer vor, damit der Anrufer sie zurücklesen kann.`,
    `6. Bleibe natürlich und geduldig; halte das Gespräch kurz und sachlich.`,
  ].join("\n");
}
