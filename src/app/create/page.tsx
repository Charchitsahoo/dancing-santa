import type { Metadata } from "next";
import { UploadStep } from "@/components/studio/upload-step";

export const metadata: Metadata = {
  title: "Add your photo",
  robots: { index: false },
};

export default function CreatePage() {
  return (
    <>
      <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">Add your photo</h1>
      <p className="mb-8 mt-3 max-w-xl text-lg text-muted-foreground">
        We find your face automatically, and you can crop it yourself any time. It all happens in your browser: your photo is never uploaded.
      </p>
      <UploadStep />
    </>
  );
}
