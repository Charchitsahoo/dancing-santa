import type { Metadata } from "next";
import { StudioHeading } from "@/components/studio/studio-heading";
import { DanceStep } from "@/components/studio/dance-step";

export const metadata: Metadata = {
  title: "Pick a dance",
  robots: { index: false },
};

export default function DancePage() {
  return (
    <>
      <StudioHeading title="Pick a dance">
        That&rsquo;s your face on the dancing Santa. Choose the moves.
      </StudioHeading>
      <DanceStep />
    </>
  );
}
