import type { Metadata } from "next";
import { DanceStep } from "@/components/studio/dance-step";

export const metadata: Metadata = {
  title: "Pick a dance",
  robots: { index: false },
};

export default function DancePage() {
  return (
    <>
      <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">Pick a dance</h1>
      <p className="mb-8 mt-3 max-w-xl text-lg text-muted-foreground">
        That&rsquo;s your face on the dancing Santa. Choose the moves.
      </p>
      <DanceStep />
    </>
  );
}
