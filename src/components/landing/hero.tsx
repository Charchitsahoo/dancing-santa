import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { HeroParallax } from "@/components/effects/hero-parallax";
import { HeroWinter } from "@/components/effects/hero-winter";
import { StringLights } from "@/components/effects/string-lights";
import { Button } from "@/components/ui/button";
import { HeroSanta } from "@/components/magic/hero-santa";
import { SurpriseButton, SurpriseHint } from "@/components/magic/surprise-button";

/** Mostly CSS motion. The only script is a tiny pointer-parallax wrapper (skipped on touch and reduced motion). */
export function Hero() {
  return (
    <HeroParallax className="relative isolate overflow-hidden">
      {/* Cinematic backdrop: warm red glow behind Santa, cool green falloff, soft vignette. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_55%_at_72%_42%,rgb(215_38_61/0.34),transparent_70%),radial-gradient(70%_60%_at_15%_10%,rgb(42_104_73/0.5),transparent_65%),linear-gradient(180deg,#0b2018_0%,#06140e_85%)]"
      />
      <HeroWinter />
      <StringLights className="absolute inset-x-0 top-0 -z-0 mt-[4.25rem]" />

      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-28 md:grid-cols-[1.1fr_0.9fr] md:pb-28 md:pt-32">
        <div>
          <p
            className="rise-in inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-3 py-1.5 text-sm font-semibold text-gold-200"
            style={{ "--rise-delay": "0s" } as CSSProperties}
          >
            <ShieldCheck className="size-4" aria-hidden />
            Runs on your device. Photos are never uploaded.
          </p>

          <h1
            className="rise-in mt-5 text-[2.9rem] font-semibold leading-[1.02] sm:text-7xl lg:text-8xl"
            style={{ "--rise-delay": "0.08s" } as CSSProperties}
          >
            Your Face.
            <br />
            <span className="shimmer-text bg-gradient-to-r from-berry-400 via-gold-300 to-berry-400 bg-clip-text text-transparent">
              Santa&rsquo;s Moves.
            </span>
          </h1>

          <p
            className="rise-in mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl"
            style={{ "--rise-delay": "0.16s" } as CSSProperties}
          >
            Upload a photo, pick a dance and watch yourself boogie as Santa. Then download the video
            and send it to someone who needs a laugh this Christmas.
          </p>

          <div
            className="rise-in mt-8 max-w-xl"
            style={{ "--rise-delay": "0.24s" } as CSSProperties}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button asChild size="lg" variant="gold" className="h-14 w-full text-base sm:col-span-2">
                <Link href="/create">
                  Create Your Dancing Santa
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-14 w-full text-base">
                <Link href="/#dances">See the dances</Link>
              </Button>
              <SurpriseButton />
            </div>
            <SurpriseHint />
          </div>
        </div>

        <div style={{ transform: "translate3d(calc(var(--px, 0) * 14px), calc(var(--py, 0) * 9px), 0) rotate(calc(var(--px, 0) * 1.4deg))" }}>
          <div
            className="rise-in relative mx-auto w-full max-w-sm"
            style={{ "--rise-delay": "0.2s" } as CSSProperties}
          >
            {/* Glow behind the figure */}
            <div
              aria-hidden
              className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle,rgb(245_196_81/0.35),transparent_68%)]"
              style={{ animation: "glow-pulse 4s ease-in-out infinite" }}
            />
            <div className="relative" style={{ animation: "float-y 5s ease-in-out infinite" }}>
              <HeroSanta />
            </div>
            <p className="pointer-events-none absolute left-[2%] top-[18%] rotate-[-6deg] rounded-full border border-snow/20 bg-forest-950/80 px-3 py-1.5 text-sm font-semibold text-gold-200 backdrop-blur-sm">
              Your face here
            </p>
          </div>
        </div>
      </div>
    </HeroParallax>
  );
}
