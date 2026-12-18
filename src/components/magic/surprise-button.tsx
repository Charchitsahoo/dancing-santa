"use client";

import { useSyncExternalStore } from "react";
import { getMagicState, subscribeMagicState } from "./magic-bus";
import { exitSurprise, startSurprise } from "./surprise";

/** The big call-to-action that starts (and ends) the Santa Surprise show. */
export function SurpriseButton() {
  const { mode } = useSyncExternalStore(subscribeMagicState, getMagicState, getMagicState);
  const on = mode === "surprise";

  return (
    <div className="surprise-wrap">
      <button
        type="button"
        id="santa-surprise"
        aria-pressed={on}
        onClick={() => (on ? exitSurprise() : startSurprise())}
        className="surprise-btn"
      >
        <span aria-hidden className="surprise-ring" />
        <span aria-hidden className="surprise-ring surprise-ring-2" />
        <span className="surprise-label">{on ? "BACK TO NORMAL" : "SANTA SURPRISE 🎅"}</span>
        <span aria-hidden className="surprise-sheen" />
      </button>
      <p className="mt-2 text-sm text-muted-foreground">
        {on ? "Press to return to the regular page." : "Press for a Christmas show with music, fireworks and a special dance."}
      </p>
    </div>
  );
}
