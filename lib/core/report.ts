export interface ReportAction {
  seq: number;
  type: string;
  description: string;
}

export interface BuildReportInput {
  caseTitle: string;
  intent: string;
  actions: ReportAction[];
  outcome: string;
}

/**
 * Assemble a plain-language back-office report from the ordered action log
 * (spec §6 — the action log is the report spine).
 *
 * Layout:
 *   <caseTitle> (<intent>)
 *
 *   Actions taken:
 *   1. <description>
 *   2. <description>
 *   ...
 *
 *   Outcome: <outcome>
 */
export function buildReport(input: BuildReportInput): string {
  const { caseTitle, intent, actions, outcome } = input;

  const ordered = [...actions].sort((a, b) => a.seq - b.seq);

  const header = `${caseTitle} (${intent})`;

  const body =
    ordered.length > 0
      ? ["Actions taken:", ...ordered.map((a, i) => `${i + 1}. ${a.description}`)].join("\n")
      : "Actions taken: (none recorded)";

  const outcomeLine = `Outcome: ${outcome}`;

  return [header, "", body, "", outcomeLine].join("\n");
}
