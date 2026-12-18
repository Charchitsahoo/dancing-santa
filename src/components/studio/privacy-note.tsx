import { Lock } from "lucide-react";

/** One quiet line under the review screens, replacing the big consent box once a photo is chosen. */
export function PrivacyNote() {
  return (
    <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground sm:text-sm">
      <Lock className="size-3.5 shrink-0" aria-hidden />
      Your photo stays on this device. Retake removes it.
    </p>
  );
}
