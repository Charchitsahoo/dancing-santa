import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SITE } from "@/config/site";

const NAV = [
  { href: "/#dances", label: "Dances" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/privacy", label: "Privacy" },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-full border border-snow/10 bg-forest-950/70 py-2 pl-4 pr-2 backdrop-blur-md">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-full font-display text-lg font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60"
        >
          <HatMark />
          <span className="whitespace-nowrap">{SITE.name}</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-2 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/60"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <Button asChild size="sm">
          <Link href="/create">Create yours</Link>
        </Button>
      </div>
    </header>
  );
}

function HatMark() {
  return (
    <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
      <path d="M5 22 C4 10 12 3 20 4 C26 5 28 11 29 17 C29 21 26 23 24 22Z" fill="#d7263d" />
      <rect x="3" y="20" width="26" height="7" rx="3.5" fill="#f7f4ec" />
      <circle cx="28" cy="16" r="3.6" fill="#f7f4ec" />
    </svg>
  );
}
