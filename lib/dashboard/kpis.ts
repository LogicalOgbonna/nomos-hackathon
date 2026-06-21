interface CaseLike { status: string }
interface CallLike { createdAt: string | Date; scorecard?: { maloReadbackCorrect?: boolean; helgaScore?: number | null } | null }

export interface Kpis {
  resolutionRate: number;
  avgHelga: number | null;
  readbackAccuracy: number | null;
  callsToday: number;
  openCount: number;
}

const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));
const dayOf = (d: string | Date) => new Date(d).toISOString().slice(0, 10);

export function computeKpis(cases: CaseLike[], calls: CallLike[], today: string): Kpis {
  const total = cases.length;
  const closed = cases.filter((c) => c.status === "closed").length;
  const scored = calls.filter((c) => c.scorecard);
  const readback = scored.filter((c) => c.scorecard?.maloReadbackCorrect).length;
  const helgas = scored.map((c) => c.scorecard?.helgaScore).filter((x): x is number => typeof x === "number");
  return {
    resolutionRate: pct(closed, total),
    avgHelga: helgas.length ? Math.round(helgas.reduce((a, b) => a + b, 0) / helgas.length) : null,
    readbackAccuracy: scored.length ? pct(readback, scored.length) : null,
    callsToday: calls.filter((c) => dayOf(c.createdAt) === today).length,
    openCount: cases.filter((c) => c.status === "open").length,
  };
}
