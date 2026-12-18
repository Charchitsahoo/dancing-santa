import type { Metadata } from "next";
import { StudioHeading } from "@/components/studio/studio-heading";
import { CustomizeStep } from "@/components/studio/customize-step";

export const metadata: Metadata = {
  title: "Customize",
  robots: { index: false },
};

export default function CustomizePage() {
  return (
    <>
      <StudioHeading title="Make it yours">
        Pick a backdrop and nudge your face until it sits just right on Santa.
      </StudioHeading>
      <CustomizeStep />
    </>
  );
}
