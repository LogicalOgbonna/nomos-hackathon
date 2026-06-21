import Link from "next/link";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/cases", label: "Cases" },
  { href: "/settings", label: "Settings" },
];

export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-hairline">
        <div className="flex items-center px-5 py-3">
          <span className="font-display text-sm font-semibold tracking-tight">Nomos — Case Clearing</span>
        </div>
      </header>
      <div className="flex">
        <nav className="w-48 shrink-0 border-r border-hairline p-4">
          <ul className="space-y-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block rounded-control border border-transparent px-3 py-1.5 text-sm hover:border-hairline">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
