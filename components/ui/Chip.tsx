export function Chip({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "voltage" | "escalate";
}) {
  const map = {
    neutral: "border-hairline text-ink/70",
    voltage: "border-voltage/50 text-ink",
    escalate: "border-escalate/50 text-escalate",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${map[tone]}`}
    >
      {children}
    </span>
  );
}
