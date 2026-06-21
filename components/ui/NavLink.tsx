"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

function isActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = isActive(href, pathname);
  return (
    <Link
      href={href}
      className={`block rounded-control px-3 py-1.5 text-sm transition-colors ${
        active
          ? "border-l-2 border-voltage bg-voltage/5 pl-[10px] font-medium"
          : "border border-transparent hover:border-hairline"
      }`}
    >
      {children}
    </Link>
  );
}
