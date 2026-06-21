import { NavLink } from "@/components/ui/NavLink";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/cases", label: "Cases" },
  { href: "/settings", label: "Settings" },
];

export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-paper text-ink">
      <header className="shrink-0 border-b border-hairline">
        <div className="flex items-center px-5 py-3">
          <span className="font-display text-sm font-semibold tracking-tight">Nomos — Case Clearing</span>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <nav className="w-48 shrink-0 overflow-y-auto border-r border-hairline p-4">
          <ul className="space-y-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <NavLink href={item.href}>{item.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main className="flex-1 overflow-y-auto px-6 pb-6">{children}</main>
      </div>
    </div>
  );
}
