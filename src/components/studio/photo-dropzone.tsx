"use client";

import { useRef, useState, type DragEvent } from "react";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UPLOAD_LIMITS } from "@/config/limits";
import { IMAGE_ACCEPT_ATTRIBUTE } from "@/lib/validation/image-file";
import { cn } from "@/lib/utils";

interface PhotoDropzoneProps {
  /** False until consent is given, and while a photo is being checked. */
  disabled: boolean;
  disabledReason?: string;
  onSelect: (file: File) => void;
}

export function PhotoDropzone({ disabled, disabledReason, onSelect }: PhotoDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    // Always cancel the default: otherwise the browser would open the dropped file in the tab.
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) onSelect(file);
  }

  return (
    <div
      onDragEnter={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        // Ignore leave events fired when moving over the zone's own children.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={handleDrop}
      className={cn(
        "flex flex-col items-center gap-5 rounded-3xl border-2 border-dashed px-6 py-12 text-center transition-colors sm:px-10 sm:py-20",
        disabled ? "border-snow/10 bg-snow/[0.02]" : "border-snow/25 bg-snow/[0.04]",
        dragging && "border-gold-400 bg-gold-400/10",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-20 place-items-center rounded-full bg-berry-500/15 text-berry-400 ring-1 ring-berry-400/30",
          disabled && "opacity-50",
        )}
      >
        <ImagePlus className="size-9" />
      </span>

      <div>
        <p className={cn("text-2xl font-semibold", disabled && "text-muted-foreground")}>
          {dragging ? "Drop it here" : "Drag a photo here"}
        </p>
        <p className="mx-auto mt-2 max-w-sm text-pretty text-sm text-muted-foreground sm:text-base">
          {disabled && disabledReason
            ? disabledReason
            : `JPG, PNG or WebP, up to ${UPLOAD_LIMITS.maxBytes / (1024 * 1024)} MB. A clear, front-facing photo works best. Group photo? You can pick your face next.`}
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_ACCEPT_ATTRIBUTE}
        className="sr-only"
        tabIndex={-1}
        aria-label="Choose a photo"
        disabled={disabled}
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Clear the value so choosing the same file again still fires a change event.
          e.target.value = "";
          if (file) onSelect(file);
        }}
      />
      <Button type="button" variant={disabled ? "outline" : "gold"} className="h-12 px-8 text-base" disabled={disabled} onClick={() => inputRef.current?.click()}>
        Browse files
      </Button>
    </div>
  );
}
