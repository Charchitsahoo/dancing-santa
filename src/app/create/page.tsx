import type { Metadata } from "next";
import { StudioHeading } from "@/components/studio/studio-heading";
import { UploadStep } from "@/components/studio/upload-step";

export const metadata: Metadata = {
  title: "Add your photo",
  robots: { index: false },
};

export default function CreatePage() {
  return (
    <>
      <StudioHeading title="Add your photo">
        We find your face automatically, and you can crop it yourself any time. It all happens in your browser: your photo is never uploaded.
      </StudioHeading>
      <UploadStep />
    </>
  );
}
