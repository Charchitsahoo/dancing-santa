"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CircleCheck, CircleMinus, CircleX, LoaderCircle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APP_ERRORS } from "@/lib/errors";
import {
  CAPABILITY_LABELS,
  REQUIRED_CAPABILITIES,
  detectCapabilities,
  getMissingRequired,
  type BrowserCapabilities,
  type CapabilityKey,
} from "@/lib/capabilities";
import { cn } from "@/lib/utils";

type CheckState =
  | { status: "checking" }
  | { status: "done"; caps: BrowserCapabilities }
  | { status: "error" };

/**
 * Reports whether this browser can run the studio. Detection only touches browser APIs,
 * so it runs after mount and the server renders the "checking" state.
 */
export function BrowserSupport() {
  const [state, setState] = useState<CheckState>({ status: "checking" });
  const [runId, setRunId] = useState(0);

  useEffect(() => {
    let cancelled = false;
    detectCapabilities()
      .then((caps) => {
        if (!cancelled) setState({ status: "done", caps });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [runId]);

  function recheck() {
    setState({ status: "checking" });
    setRunId((id) => id + 1);
  }

  const missing = state.status === "done" ? getMissingRequired(state.caps) : [];
  const ready = state.status === "done" && missing.length === 0;

  return (
    <section
      aria-labelledby="browser-support-heading"
      className="rounded-xl border border-snow/10 bg-forest-900/70 p-6 backdrop-blur-sm sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="browser-support-heading" className="text-2xl font-semibold">
            Browser check
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your photo never leaves this device, so your browser does the work.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={recheck}
          disabled={state.status === "checking"}
        >
          <RotateCw aria-hidden />
          Check again
        </Button>
      </div>

      <div aria-live="polite" className="mt-6">
        {state.status === "checking" && (
          <p className="flex items-center gap-2 text-muted-foreground">
            <LoaderCircle className="size-5 animate-spin" aria-hidden />
            Checking what your browser supports…
          </p>
        )}

        {state.status === "error" && (
          <Verdict tone="bad" title={APP_ERRORS.BROWSER_UNSUPPORTED.title}>
            {APP_ERRORS.BROWSER_UNSUPPORTED.message}
          </Verdict>
        )}

        {state.status === "done" && (
          <>
            {ready ? (
              <Verdict tone="good" title="Ready to dance">
                Everything Santa needs is available in this browser.
              </Verdict>
            ) : (
              <Verdict tone="bad" title={APP_ERRORS.BROWSER_UNSUPPORTED.title}>
                {APP_ERRORS.BROWSER_UNSUPPORTED.message}
              </Verdict>
            )}

            <ul className="mt-6 grid gap-2 sm:grid-cols-2">
              {(Object.keys(CAPABILITY_LABELS) as CapabilityKey[]).map((key) => (
                <CapabilityRow
                  key={key}
                  label={CAPABILITY_LABELS[key]}
                  supported={state.caps[key]}
                  required={REQUIRED_CAPABILITIES.includes(key)}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

function Verdict({
  tone,
  title,
  children,
}: {
  tone: "good" | "bad";
  title: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border px-4 py-3",
        tone === "good"
          ? "border-gold-400/40 bg-gold-400/10"
          : "border-berry-400/40 bg-berry-500/10",
      )}
    >
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

function CapabilityRow({
  label,
  supported,
  required,
}: {
  label: string;
  supported: boolean;
  required: boolean;
}) {
  const Icon = supported ? CircleCheck : required ? CircleX : CircleMinus;
  return (
    <li className="flex items-center gap-3 rounded-lg bg-snow/[0.03] px-3 py-2 text-sm">
      <Icon
        aria-hidden
        className={cn(
          "size-5 shrink-0",
          supported ? "text-gold-400" : required ? "text-berry-400" : "text-muted-foreground",
        )}
      />
      <span className="flex-1">{label}</span>
      <span className="text-xs text-muted-foreground">
        {supported ? "Supported" : required ? "Missing" : "Optional"}
      </span>
    </li>
  );
}
