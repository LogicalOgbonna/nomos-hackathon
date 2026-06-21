import { NavRail } from "@/components/shell/NavRail";
import { ShellHeader } from "@/components/shell/ShellHeader";

export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex h-screen overflow-hidden bg-paper text-ink">
      <NavRail />
      <div className="flex min-w-0 flex-1 flex-col">
        <ShellHeader />
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
