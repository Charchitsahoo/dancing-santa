"use client";

import Link from "next/link";
import { ArrowRight, Camera, CircleCheck, Crop, Hand } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BitmapCanvas } from "./bitmap-canvas";
import { FaceSpriteCanvas } from "./face-sprite-canvas";
import { useStudio, type ReadyAnalysis } from "./studio-provider";

/** Shows the crop and the cut-out made from it, and the three choices: Retake, Adjust Crop, Confirm. */
export function CropPreview({ analysis, fileName }: { analysis: ReadyAnalysis; fileName: string }) {
  const { clearPhoto, adjustCrop } = useStudio();
  const byHand = analysis.crop.faceIndex === null;

  return (
    <div className="grid gap-6">
      <div>
        <h2 className="text-2xl font-semibold leading-tight sm:text-3xl">Does this look right?</h2>
        <p className="mt-2 flex items-start gap-2 text-muted-foreground" aria-live="polite">
          {byHand ? (
            <Hand className="mt-1 size-4 shrink-0 text-gold-400" aria-hidden />
          ) : (
            <CircleCheck className="mt-1 size-4 shrink-0 text-gold-400" aria-hidden />
          )}
          <span>
            {byHand
              ? "Cropped by you. Santa will wear exactly the face you framed."
              : analysis.faces.length > 1
                ? `We found ${analysis.faces.length} faces and picked the biggest. Not you? Adjust Crop to choose yours.`
                : "We found your face and framed it. Not quite right? Adjust the crop."}
          </span>
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <figure className="grid gap-2">
          <BitmapCanvas
            bitmap={analysis.bitmap}
            label="Your cropped photo"
            className="aspect-square w-full rounded-2xl bg-forest-900 ring-1 ring-snow/10"
          />
          <figcaption className="text-sm text-muted-foreground">Your crop · {fileName}</figcaption>
        </figure>
        <figure className="grid gap-2">
          <FaceSpriteCanvas sprite={analysis.sprite} className="rounded-2xl ring-1 ring-snow/10" />
          <figcaption className="text-sm text-muted-foreground">What goes under Santa&rsquo;s hat and beard</figcaption>
        </figure>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" onClick={clearPhoto}>
          <Camera aria-hidden />
          Retake
        </Button>
        <Button type="button" variant="outline" onClick={adjustCrop}>
          <Crop aria-hidden />
          Adjust Crop
        </Button>
        <Button asChild variant="gold">
          <Link href="/create/dance">
            Confirm
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
    </div>
  );
}
