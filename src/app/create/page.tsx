import type { Metadata } from "next";
import { BrowserSupport } from "@/components/system/browser-support";

export const metadata: Metadata = {
  title: "Create",
  robots: { index: false },
};

/**
 * Interim page. The upload flow (photo, consent, face detection) replaces this in Phase 3.
 * Until then it does one real job: tell people whether their browser can run the studio.
 */
export default function CreatePage() {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-5 pb-8 pt-32">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold-400">Create</p>
      <h1 className="mt-3 text-4xl font-semibold leading-tight sm:text-5xl">
        The studio is almost ready
      </h1>
      <p className="mt-4 max-w-xl text-lg text-muted-foreground">
        Photo upload and face detection are the next things we&rsquo;re adding. In the meantime,
        check that your browser has everything Santa needs.
      </p>
      <div className="mt-10">
        <BrowserSupport />
      </div>
    </main>
  );
}
