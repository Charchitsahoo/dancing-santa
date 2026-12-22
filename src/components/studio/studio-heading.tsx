import type { ReactNode } from "react";
import { Flourish } from "./flourish";

/** The title block every studio step starts with: centred, with one size scale across steps. */
export function StudioHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mx-auto mb-8 max-w-2xl text-center sm:mb-10">
      <h1 className="heading-festive text-balance text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">{title}</h1>
      <Flourish className="mt-4" />
      {children && <p className="mx-auto mt-4 max-w-xl text-pretty text-base text-muted-foreground sm:text-lg">{children}</p>}
    </header>
  );
}
