import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 pb-8 pt-32 text-center">
      <p className="text-6xl" aria-hidden>
        🎅
      </p>
      <h1 className="mt-4 text-4xl font-semibold">Santa can&rsquo;t find that page</h1>
      <p className="mt-3 text-muted-foreground">
        The link may be old or mistyped. Let&rsquo;s get you back to the dance floor.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild variant="gold" size="lg">
          <Link href="/create">Create your Santa</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </main>
  );
}
