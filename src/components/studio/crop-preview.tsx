"use client";

import Link from "next/link";
import { ArrowRight, Camera, CircleCheck, Crop, Hand } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BitmapCanvas } from "./bitmap-canvas";
import { FaceSpriteCanvas } from "./face-sprite-canvas";
import { ActionBar, Panel, PanelHeading } from "./panel";
import { PrivacyNote } from "./privacy-note";
import { useStudio, type ReadyAnalysis } from "./studio-provider";

/** Shows the crop and the cut-out made from it, and the three choices: Retake, Adjust Crop, Confirm. */
export function CropPreview({ analysis, fileName }: { analysis: ReadyAnalysis; fileName: string }) {
  const { clearPhoto, adjustCrop } = useStudio();
  const byHand = analysis.crop.faceIndex === null;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Panel>
        <PanelHeading
          title="Does this look right?"
          icon={
            byHand ? (
              <Hand className="mt-1 size-4 shrink-0 text-gold-400" aria-hidden />
            ) : (
              <CircleCheck className="mt-1 size-4 shrink-0 text-gold-400" aria-hidden />
            )
          }
        >
          {byHand
            ? "Cropped by you. Santa will wear exactly the face you framed."
            : analysis.faces.length > 1
              ? `We found ${analysis.faces.length} faces and picked the biggest. Not you? Adjust Crop to choose yours.`
              : "We found your face and framed it. Not quite right? Adjust the crop."}
        </PanelHeading>

        <div className="mx-auto grid max-w-xl grid-cols-2 gap-3 sm:gap-6">
          <figure className="grid gap-2">
            <BitmapCanvas
              bitmap={analysis.bitmap}
              label="Your cropped photo"
              className="aspect-square w-full rounded-2xl bg-forest-950 ring-1 ring-snow/10"
            />
            <figcaption className="truncate text-center text-xs text-muted-foreground sm:text-sm">Your crop · {fileName}</figcaption>
          </figure>
          <figure className="grid gap-2">
            <FaceSpriteCanvas sprite={analysis.sprite} className="rounded-2xl ring-1 ring-snow/10" />
            <figcaption className="text-center text-xs text-muted-foreground sm:text-sm">On Santa</figcaption>
          </figure>
        </div>

        <ActionBar
          secondary={
            <>
              <Button type="button" variant="outline" className="h-12 px-6" onClick={clearPhoto}>
                <Camera aria-hidden />
                Retake
              </Button>
              <Button type="button" variant="outline" className="h-12 px-6" onClick={adjustCrop}>
                <Crop aria-hidden />
                Adjust Crop
              </Button>
            </>
          }
          primary={
            <Button asChild variant="gold" className="h-12 px-8 text-base">
              <Link href="/create/dance">
                Confirm
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          }
        />
      </Panel>
      <PrivacyNote />
    </div>
  );
}
