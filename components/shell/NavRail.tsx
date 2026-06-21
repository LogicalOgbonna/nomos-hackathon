"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconDashboard, IconCases, IconCalls, IconSettings } from "@/components/ui/icons";

const ITEMS = [
  { href: "/", label: "Dashboard", Icon: IconDashboard },
  { href: "/cases", label: "Cases", Icon: IconCases },
  { href: "/calls", label: "Calls", Icon: IconCalls },
  { href: "/settings", label: "Settings", Icon: IconSettings },
];

function isActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function NavRail() {
  const pathname = usePathname();
  return (
    <div className="z-20 flex w-[66px] shrink-0 flex-col items-center border-r border-hairline bg-panel py-3.5">
      <div className="mb-[18px] flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] border border-line2 bg-black">
        <div className="-mt-[3px] h-[11px] w-[11px] -rotate-45 border-2 border-r-0 border-t-0 border-voltage" />
      </div>
      <nav className="flex w-full flex-col gap-0.5">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = isActive(href, pathname);
          return (
            <Link
              key={href}
              href={href}
              className={`relative flex flex-col items-center gap-[5px] py-2.5 ${
                active ? "text-voltage" : "text-ink-faint hover:text-ink-dim"
              }`}
            >
              {active && (
                <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-sm bg-voltage" />
              )}
              <Icon />
              <span className="font-mono text-[8px] tracking-[0.04em]">{label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="flex-1" />
      <div className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border border-line2 bg-raised text-[11px] font-semibold text-ink-dim">
        OP
      </div>
    </div>
  );
}
