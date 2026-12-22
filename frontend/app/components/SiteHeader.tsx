"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/app/context/AuthContext";
import { STAGES, useRun } from "@/app/context/RunContext";

const LINKS = [
  { href: "/lab", label: "New scan" },
  { href: "/library", label: "Library" },
  { href: "/blog", label: "Notes", minor: true },
  { href: "/settings", label: "Settings", minor: true },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const { user, loading, available } = useAuth();
  const { run } = useRun();
  return (
    <header className="site-head wrap">
      <Link href="/" className="wordmark" aria-label="Hiatus, home">hi<i />atus</Link>
      <nav aria-label="Main">
        {LINKS.map(({ href, label, minor }) => (
          <Link key={href} href={href} className={minor ? "hide-s" : ""} aria-current={pathname.startsWith(href) ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
      <div className="end">
        {run.status === "running" && pathname !== "/lab" && (
          <Link href="/lab" className="scan-pill">Scan running: {STAGES[Math.min(run.stage, 4)].name.toLowerCase()}</Link>
        )}
        {available && !loading && (user
          ? <Link href="/settings" className="link small">{user.displayName || user.email}</Link>
          : <Link href="/login" className="link">Sign in</Link>)}
      </div>
    </header>
  );
}
