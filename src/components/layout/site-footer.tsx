import Link from "next/link";
import { Lock } from "lucide-react";
import { SITE } from "@/config/site";

const LINKS = [
  { href: "/create", label: "Create a dancing Santa" },
  { href: "/#dances", label: "Dances" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/privacy", label: "Privacy" },
] as const;

export function SiteFooter() {
  return (
    <footer className="relative mt-24">
      <div aria-hidden className="candy-stripe h-2 w-full" />
      <div className="bg-forest-900">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="font-display text-2xl font-semibold">{SITE.name}</p>
            <p className="mt-2 max-w-sm text-muted-foreground">
              Silly, festive and a little bit magical. Make someone&rsquo;s holidays with a dancing
              Santa that has their face.
            </p>
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-3 py-1.5 text-sm text-gold-200">
              <Lock className="size-4" aria-hidden />
              Photos stay on your device
            </p>
          </div>

          <nav aria-label="Footer">
            <ul className="grid gap-2">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="rounded text-muted-foreground outline-none transition-colors hover:text-gold-300 focus-visible:ring-[3px] focus-visible:ring-ring/60"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="border-t border-snow/10 px-5 py-5 text-center text-sm text-muted-foreground">
          Only use photos of people who&rsquo;ve said yes. Happy holidays! 🎄
        </div>
      </div>
    </footer>
  );
}
