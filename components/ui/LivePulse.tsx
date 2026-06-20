export function LivePulse({ tone = "voltage" }: { tone?: "voltage" | "escalate" }) {
  const c = tone === "voltage" ? "bg-voltage" : "bg-escalate";
  return (
    <span className="relative inline-flex h-2 w-2">
      <span className={`absolute inline-flex h-full w-full rounded-full ${c} animate-pulse2`} />
      <span className={`relative inline-flex h-2 w-2 rounded-full ${c}`} />
    </span>
  );
}
