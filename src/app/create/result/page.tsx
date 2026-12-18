import type { Metadata } from "next";
import { ResultStep } from "@/components/studio/result-step";

export const metadata: Metadata = {
  title: "Your dancing Santa",
  robots: { index: false },
};

export default function ResultPage() {
  return <ResultStep />;
}
