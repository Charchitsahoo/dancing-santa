import type { ReactNode } from "react";
import { Flourish } from "@/components/studio/flourish";

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  id: string;
  children?: ReactNode;
}

export function SectionHeading({ eyebrow, title, id, children }: SectionHeadingProps) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold-400">{eyebrow}</p>
      <h2 id={id} className="mt-3 text-4xl font-semibold leading-tight sm:text-5xl">
        {title}
      </h2>
      <Flourish className="mt-5" />
      {children ? <p className="mt-5 text-lg text-muted-foreground">{children}</p> : null}
    </div>
  );
}
