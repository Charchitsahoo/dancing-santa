import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The one card style the studio uses to hold a step's content (same radius, border and padding everywhere). */
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        "panel-festive rounded-3xl border border-snow/10 bg-forest-900/60 p-4 shadow-[0_28px_60px_-32px_rgb(0_0_0/0.85)] backdrop-blur-sm sm:p-6 lg:p-8",
        className,
      )}
    >
      {children}
    </section>
  );
}

/** Panel title block: centred heading and one supporting line. */
export function PanelHeading({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mx-auto mb-6 max-w-xl text-center sm:mb-8">
      <h2 className="text-balance text-2xl font-semibold leading-tight sm:text-3xl">{title}</h2>
      {children && (
        <p className="mt-2 flex items-start justify-center gap-2 text-pretty text-left text-sm text-muted-foreground sm:text-base">
          {icon}
          <span>{children}</span>
        </p>
      )}
    </div>
  );
}

/**
 * Buttons under a panel: the main action is on the right on wide screens and on top, full width,
 * on phones; the secondary actions sit together on the other side.
 */
export function ActionBar({ primary, secondary }: { primary: ReactNode; secondary: ReactNode }) {
  return (
    <div className="mt-6 flex flex-col gap-3 border-t border-snow/10 pt-6 sm:mt-8 sm:flex-row sm:items-center sm:justify-between">
      <div className="order-2 flex gap-3 sm:order-1 [&>*]:flex-1 sm:[&>*]:flex-none">{secondary}</div>
      <div className="order-1 flex sm:order-2 [&>*]:flex-1 sm:[&>*]:flex-none">{primary}</div>
    </div>
  );
}
