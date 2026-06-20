import { Chip } from "@/components/ui/Chip";
import { LivePulse } from "@/components/ui/LivePulse";

const TONE: Record<string, "neutral" | "voltage" | "escalate"> = {
  open: "neutral",
  calling: "voltage",
  processing: "neutral",
  waiting: "neutral",
  needs_human: "escalate",
  closed: "neutral",
  // user statuses
  active: "neutral",
  incomplete: "voltage",
  needs_info: "voltage",
  onboarding: "neutral",
  blocked: "escalate",
};

export function StatusPill({ status }: { status: string }) {
  const tone = TONE[status] ?? "neutral";
  return (
    <Chip tone={tone}>
      {status === "calling" ? <LivePulse /> : null}
      {status.replace(/_/g, " ")}
    </Chip>
  );
}
