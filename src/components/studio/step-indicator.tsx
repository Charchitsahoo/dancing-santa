"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { STUDIO_STEPS } from "@/config/steps";
import { cn } from "@/lib/utils";

export function StepIndicator() {
  const pathname = usePathname();
  // The current step is the one whose route matches best; /create alone is the photo step.
  const currentIndex = Math.max(
    0,
    STUDIO_STEPS.findIndex((s) => s.href === pathname),
  );

  return (
    <nav aria-label="Progress" className="mx-auto w-full max-w-2xl">
      <ol className="flex items-center gap-2">
        {STUDIO_STEPS.map((step, i) => {
          const done = i < currentIndex;
          const current = i === currentIndex;
          const body = (
            <>
              <span
                aria-hidden
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold",
                  done && "bg-gold-400 text-forest-950",
                  current && "bg-berry-500 text-white ring-4 ring-berry-500/25",
                  !done && !current && "bg-snow/10 text-muted-foreground",
                )}
              >
                {done ? <Check className="size-4" /> : i + 1}
              </span>
              <span
                className={cn(
                  "hidden text-sm font-semibold sm:inline",
                  current ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {step.label}
              </span>
            </>
          );

          return (
            <li key={step.id} className="flex flex-1 items-center gap-2 last:flex-none">
              {done && step.available ? (
                <Link href={step.href} className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60">
                  {body}
                </Link>
              ) : (
                <span aria-current={current ? "step" : undefined} className="flex items-center gap-2">
                  {body}
                  <span className="sr-only">
                    {step.label}
                    {current ? " (current step)" : done ? " (done)" : ""}
                  </span>
                </span>
              )}
              {i < STUDIO_STEPS.length - 1 && (
                <span aria-hidden className={cn("h-px flex-1", done ? "bg-gold-400/60" : "bg-snow/15")} />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
