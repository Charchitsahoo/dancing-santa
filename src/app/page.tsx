import { DanceShowcase } from "@/components/landing/dance-showcase";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { SantaDefs } from "@/components/landing/santa-art";
import { SantaFur } from "@/components/landing/santa-fur";
import { SectionHeading } from "@/components/landing/section-heading";

export default function HomePage() {
  return (
    <main id="main" className="flex-1">
      <SantaDefs />
      <SantaFur />
      <Hero />

      <section id="dances" aria-labelledby="dances-heading" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-8">
        <SectionHeading eyebrow="Pick your moves" title="Eight dances, zero rhythm required" id="dances-heading">
          Press Preview on any card to watch it dance.
        </SectionHeading>
        <div className="mt-14">
          <DanceShowcase />
        </div>
      </section>

      <HowItWorks />
      <FinalCta />
    </main>
  );
}
