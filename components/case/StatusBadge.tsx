import { StatusPill } from "@/components/ui/StatusPill";
export function StatusBadge({ status }: { status: string }) {
  return <StatusPill status={status} />;
}
