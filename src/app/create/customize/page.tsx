import type { Metadata } from "next";
import { CustomizeStep } from "@/components/studio/customize-step";

export const metadata: Metadata = {
  title: "Customize",
  robots: { index: false },
};

export default function CustomizePage() {
  return (
    <>
      <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">Make it yours</h1>
      <p className="mb-8 mt-3 max-w-xl text-lg text-muted-foreground">
        Pick a backdrop and nudge your face until it sits just right on Santa.
      </p>
      <CustomizeStep />
    </>
  );
}
