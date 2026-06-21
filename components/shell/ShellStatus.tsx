"use client";
import { useEffect, useState } from "react";

type Kpis = {
  resolutionRate: number;
  avgHelga: number | null;
  readbackAccuracy: number | null;
};

const fmtClock = (d: Date) => d.toTimeString().slice(0, 8);

export function ShellStatus() {
  const [clock, setClock] = useState("--:--:--");
  const [kpis, setKpis] = useState<Kpis | null>(null);

  useEffect(() => {
    setClock(fmtClock(new Date()));
    const t = setInterval(() => setClock(fmtClock(new Date())), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let active = true;
    async function tick() {
      if (document.hidden) return;
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        setKpis(data.kpis ?? null);
      }
    }
    tick();
    const t = setInterval(tick, 4000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  const cells: { value: string; label: string; color: string }[] = [
    {
      value: kpis ? `${kpis.resolutionRate}%` : "—",
      label: "res",
      color: kpis && kpis.resolutionRate > 0 ? "text-ink" : "text-escalate",
    },
    {
      value: kpis?.avgHelga != null ? `${kpis.avgHelga}/10` : "—",
      label: "helga",
      color: "text-amber",
    },
    {
      value: kpis?.readbackAccuracy != null ? `${kpis.readbackAccuracy}%` : "—",
      label: "readbk",
      color: "text-ink",
    },
  ];

  return (
    <>
      <div className="flex items-center gap-[7px]">
        <span className="h-[7px] w-[7px] rounded-full bg-voltage" />
        <span className="font-mono text-[11px] tracking-[0.06em] text-voltage">LIVE</span>
        <span className="font-mono text-[11px] text-ink-faint">{clock}</span>
      </div>
      <div className="flex flex-1 justify-center">
        <div className="flex h-8 w-full max-w-[440px] items-center gap-2 rounded-[7px] border border-line2 px-3 text-ink-faint">
          <span className="text-[12.5px]">Search cases, counterparties, MaLo-IDs…</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {cells.map((c, i) => (
          <div key={c.label} className="flex items-center gap-2">
            {i > 0 && <span className="h-[22px] w-px bg-hairline" />}
            <div className="text-right">
              <div className={`font-mono text-xs font-semibold ${c.color}`}>{c.value}</div>
              <div className="font-mono text-[8px] uppercase tracking-[0.08em] text-ink-faint">
                {c.label}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
