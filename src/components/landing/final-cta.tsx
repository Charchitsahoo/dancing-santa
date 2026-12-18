import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/effects/reveal";
import { Button } from "@/components/ui/button";

export function FinalCta() {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-28" aria-labelledby="cta-heading">
      <Reveal>
        <div className="relative isolate overflow-hidden rounded-[2rem] border border-gold-400/25 px-6 py-14 text-center sm:px-12 sm:py-20">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(70%_90%_at_50%_0%,rgb(215_38_61/0.45),transparent_70%),linear-gradient(180deg,#143526,#0b2018)]"
          />
          <h2 id="cta-heading" className="mx-auto max-w-2xl text-4xl font-semibold leading-tight sm:text-5xl">
            Ready to see yourself in a red suit?
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-lg text-muted-foreground">
            It takes a minute, costs nothing and your photo never leaves your device.
          </p>
          <Button asChild size="lg" variant="gold" className="mt-8">
            <Link href="/create">
              Create Your Dancing Santa
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </Reveal>
    </section>
  );
}
