import { BrowserSupport } from "@/components/system/browser-support";
import { BACKGROUNDS } from "@/config/backgrounds";
import { DANCES, formatDuration, getDanceDurationSec } from "@/config/dances";
import { SITE } from "@/config/site";

/**
 * Phase 1 home: confirms the design tokens, fonts, config and browser checks are wired up.
 * Phase 2 replaces this page with the full landing page.
 */
export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-10 px-5 py-14 sm:py-20">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold-400">
          {SITE.name}
        </p>
        <h1 className="mt-3 text-5xl font-semibold leading-[1.05] sm:text-7xl">
          Your Face. <span className="text-berry-400">Santa&rsquo;s</span> Moves.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted-foreground">
          The studio foundations are in place. Next up is the landing page and design system.
        </p>
      </header>

      <BrowserSupport />

      <section aria-labelledby="dances-heading">
        <h2 id="dances-heading" className="text-2xl font-semibold">
          Dance templates
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {DANCES.map((dance) => (
            <li
              key={dance.id}
              className="flex items-start gap-4 rounded-lg border border-snow/10 bg-forest-900/60 p-4"
            >
              <span
                aria-hidden
                className="mt-1 size-3 shrink-0 rounded-full"
                style={{ backgroundColor: dance.accent, boxShadow: `0 0 12px ${dance.accent}` }}
              />
              <div className="flex-1">
                <p className="font-semibold">{dance.name}</p>
                <p className="text-sm text-muted-foreground">{dance.tagline}</p>
              </div>
              <span className="text-sm tabular-nums text-gold-300">
                {formatDuration(getDanceDurationSec(dance))}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="backgrounds-heading">
        <h2 id="backgrounds-heading" className="text-2xl font-semibold">
          Backgrounds
        </h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {BACKGROUNDS.map((bg) => (
            <li key={bg.id} className="overflow-hidden rounded-lg border border-snow/10">
              <div
                aria-hidden
                className="h-20"
                style={{ background: `linear-gradient(to bottom, ${bg.sky.join(", ")})` }}
              />
              <p className="bg-forest-900 px-3 py-2 text-sm font-medium">{bg.name}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
