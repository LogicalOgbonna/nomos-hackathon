import { ShellStatus } from "@/components/shell/ShellStatus";

export function ShellHeader() {
  return (
    <header className="flex h-[54px] shrink-0 items-center gap-[18px] border-b border-hairline bg-paper px-[22px]">
      <div className="font-mono text-[13px] font-semibold tracking-[0.18em] text-ink">NOMOS</div>
      <ShellStatus />
    </header>
  );
}
