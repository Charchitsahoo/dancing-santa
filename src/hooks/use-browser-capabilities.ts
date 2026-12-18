"use client";

import { useEffect, useState } from "react";
import {
  detectCapabilities,
  getMissingRequired,
  type BrowserCapabilities,
  type CapabilityKey,
} from "@/lib/capabilities";

export type CapabilityState =
  | { status: "checking" }
  | { status: "ready"; caps: BrowserCapabilities; missing: CapabilityKey[] };

// One detection per page load, shared by every component that asks.
let cached: Promise<BrowserCapabilities> | null = null;

/** Tells a component whether this browser can run the studio. Starts as "checking". */
export function useBrowserCapabilities(): CapabilityState {
  const [state, setState] = useState<CapabilityState>({ status: "checking" });

  useEffect(() => {
    let cancelled = false;
    cached ??= detectCapabilities();
    cached
      .then((caps) => {
        if (!cancelled) setState({ status: "ready", caps, missing: getMissingRequired(caps) });
      })
      .catch(() => {
        // If detection itself fails, don't block people: the real operations report their own errors.
        cached = null;
        if (!cancelled) {
          setState({ status: "ready", caps: {} as BrowserCapabilities, missing: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
