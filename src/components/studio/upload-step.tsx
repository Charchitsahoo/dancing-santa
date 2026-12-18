"use client";

import { Crop, LoaderCircle, ScanFace, Sun } from "lucide-react";
import { BrowserSupport } from "@/components/system/browser-support";
import { useBrowserCapabilities } from "@/hooks/use-browser-capabilities";
import { ConsentCheckbox } from "./consent-checkbox";
import { ErrorNotice } from "./error-notice";
import { PhotoDropzone } from "./photo-dropzone";
import { PhotoReview } from "./photo-review";
import { useStudio } from "./studio-provider";

/** Step 1: consent, then the photo. Everything after that is handled by <PhotoReview>. */
export function UploadStep() {
  const { consent, setConsent, photo, analysis, selectFile } = useStudio();
  const capabilities = useBrowserCapabilities();

  // Missing required browser features: say so up front instead of failing later.
  if (capabilities.status === "ready" && capabilities.missing.length > 0) {
    return <BrowserSupport />;
  }

  const validating = analysis.status === "working" && !photo;

  // Once a photo is chosen, the review screens (preview, crop editor) take the full width.
  if (photo) return <PhotoReview photo={photo} />;

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-5">
      <ConsentCheckbox checked={consent} onChange={setConsent} />
      <PhotoDropzone
        disabled={!consent || validating}
        disabledReason={!consent ? "Tick the box above to turn on photo upload." : undefined}
        onSelect={selectFile}
      />
      {validating && (
        <p aria-live="polite" className="flex items-center justify-center gap-2 text-muted-foreground">
          <LoaderCircle className="size-5 animate-spin" aria-hidden />
          Checking your photo…
        </p>
      )}
      {analysis.status === "failed" && <ErrorNotice code={analysis.code} />}
      <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <Sun className="size-4 text-gold-400" aria-hidden />
          Good, even light
        </li>
        <li className="flex items-center gap-2">
          <ScanFace className="size-4 text-gold-400" aria-hidden />
          Facing the camera
        </li>
        <li className="flex items-center gap-2">
          <Crop className="size-4 text-gold-400" aria-hidden />
          Crop it yourself if needed
        </li>
      </ul>
    </div>
  );
}
