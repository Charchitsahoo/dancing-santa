"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useStudio, type Analysis } from "@/components/studio/studio-provider";

type ReadyAnalysis = Extract<Analysis, { status: "ready" }>;

/**
 * For the steps after the photo: returns the ready face analysis, or `null` while it is not.
 * Opening /create/dance directly (or after a refresh) has no photo, so we send the visitor back
 * to the upload step instead of showing an empty page.
 */
export function useRequireFace(): ReadyAnalysis | null {
  const { analysis } = useStudio();
  const router = useRouter();
  const missing = analysis.status === "idle" || analysis.status === "failed";

  useEffect(() => {
    if (missing) router.replace("/create");
  }, [missing, router]);

  return analysis.status === "ready" ? analysis : null;
}
