"use client";

import { LoaderCircle } from "lucide-react";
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

  return (
    <div className="grid gap-6">
      <ConsentCheckbox checked={consent} onChange={setConsent} />

      {photo ? (
        <PhotoReview photo={photo} />
      ) : (
        <>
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
        </>
      )}
    </div>
  );
}
