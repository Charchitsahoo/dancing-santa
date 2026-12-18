import type { ReactNode } from "react";
import { DanceShowcase } from "@/components/landing/dance-showcase";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { SantaArt, SantaDefs } from "@/components/landing/santa-art";
import { SantaFur } from "@/components/landing/santa-fur";
import { DANCES } from "@/config/dances";
import type { DanceId } from "@/types/dance";
import { SectionHeading } from "@/components/landing/section-heading";

export default function HomePage() {
  // Drawn here, on the server, and handed to the (client) showcase as ready-made markup.
  const art = Object.fromEntries(
    DANCES.map((d) => [d.id, <SantaArt key={d.id} dance={d.id} className="h-52 w-auto" />]),
  ) as Record<DanceId, ReactNode>;

  return (
    <main id="main" className="flex-1">
      <SantaDefs />
      <SantaFur />
      <Hero />

      <section id="dances" aria-labelledby="dances-heading" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-8">
        <SectionHeading eyebrow="Pick your moves" title="Five dances, zero rhythm required" id="dances-heading">
          Press Preview on any card to watch it dance.
        </SectionHeading>
        <div className="mt-14">
          <DanceShowcase art={art} />
        </div>
      </section>

      <HowItWorks />
      <FinalCta />
    </main>
  );
}
