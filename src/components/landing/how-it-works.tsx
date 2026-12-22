import { Download, Palette, ScanFace, Upload, type LucideIcon } from "lucide-react";
import { Reveal } from "@/components/effects/reveal";
import { SectionHeading } from "./section-heading";

interface Step {
  icon: LucideIcon;
  title: string;
  body: string;
}

const STEPS: readonly Step[] = [
  {
    icon: Upload,
    title: "Add a photo",
    body: "Pick a clear, front-facing JPG, PNG or WebP under 10 MB. Only use someone else's face if they've said yes.",
  },
  {
    icon: ScanFace,
    title: "We find the face",
    body: "Face detection runs inside your browser. If it needs a nudge, you can move and resize the face yourself.",
  },
  {
    icon: Palette,
    title: "Choose the moves",
    body: "Eight dances and five Christmas backdrops. Preview the result before you make the video.",
  },
  {
    icon: Download,
    title: "Download and share",
    body: "Your MP4 is made on your device. Save it, or send it straight from your phone's share menu.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-28">
      <SectionHeading eyebrow="How it works" title="From selfie to shimmy" id="how-heading">
        Four steps, no account, nothing to install.
      </SectionHeading>

      <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, i) => (
          <li key={step.title}>
            <Reveal className="h-full">
              <div className="relative h-full rounded-xl border border-snow/10 bg-gradient-to-b from-forest-800/80 to-forest-900/80 p-6">
                <span
                  aria-hidden
                  className="absolute right-5 top-4 font-display text-5xl font-semibold text-snow/[0.07]"
                >
                  {i + 1}
                </span>
                <span className="grid size-12 place-items-center rounded-full bg-berry-500/15 text-berry-400 ring-1 ring-berry-400/30">
                  <step.icon className="size-6" aria-hidden />
                </span>
                <h3 className="mt-5 text-xl font-semibold">
                  <span className="sr-only">Step {i + 1}: </span>
                  {step.title}
                </h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}
