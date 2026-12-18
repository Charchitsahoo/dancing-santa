"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Last-resort screen for an unexpected error, so nobody is left with a blank page. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 pb-8 pt-32 text-center">
      <p className="text-6xl" aria-hidden>
        🎄
      </p>
      <h1 className="mt-4 text-4xl font-semibold">Something went wrong</h1>
      <p className="mt-3 text-muted-foreground">
        That wasn&rsquo;t supposed to happen. Your photo never left your device. Please try again.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button variant="gold" size="lg" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </main>
  );
}
