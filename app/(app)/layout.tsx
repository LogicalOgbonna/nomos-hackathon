import Link from "next/link";

const NAV = [
  { href: "/cases", label: "Cases" },
  { href: "/admin", label: "Admin" },
];

export default function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      <header className="border-b border-[var(--ink)]">
        <div className="flex items-center px-5 py-3">
          <span className="text-sm font-semibold tracking-tight">
            Nomos — Case Clearing
          </span>
        </div>
      </header>
      <div className="flex">
        <nav className="w-48 shrink-0 border-r border-neutral-300 p-4">
          <ul className="space-y-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="block border border-transparent px-3 py-1.5 text-sm hover:border-neutral-300"
                >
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
