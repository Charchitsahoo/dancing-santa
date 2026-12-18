import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Fades and lifts content in as it scrolls into view. Pure CSS (scroll-driven animation),
 * so it adds no JavaScript. Content is fully visible by default: browsers without support,
 * people with reduced-motion on, and the server-rendered HTML all just show it.
 * See `.reveal` in globals.css.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("reveal", className)}>{children}</div>;
}
