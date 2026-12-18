import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Santa Dance Studio handles your photos: on your device, not uploaded.",
};

export default function PrivacyPage() {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-5 pb-8 pt-32">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold-400">Privacy</p>
      <h1 className="mt-3 text-4xl font-semibold leading-tight sm:text-5xl">
        Your photo stays with you
      </h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Santa Dance Studio is built so that we never need your photo. Here is exactly what happens
        to it.
      </p>

      <div className="mt-12 grid gap-10">
        <Block title="Photos are processed on your device">
          Face detection, placing the face on Santa and making the video all happen inside your
          browser. Your photo is not sent to our servers or to any third party, and we don&rsquo;t
          keep a copy. Close the tab and it&rsquo;s gone.
        </Block>

        <Block title="Your video is yours">
          The finished MP4 is created on your device too. It is only stored if you save it. If we
          ever add optional share links that host a video online, that will be clearly labelled, will
          be your choice each time, and will come with a button to delete the video.
        </Block>

        <Block title="Using someone else&rsquo;s face">
          Before processing a photo, you&rsquo;ll be asked to confirm that the person in it has
          agreed to it being used. Please only use photos of people who have said yes, and don&rsquo;t
          use the studio to mock, harass or mislead anyone.
        </Block>

        <Block title="Cookies, accounts and tracking">
          There are no accounts, no advertising and no analytics in this version, so the site
          doesn&rsquo;t set tracking cookies. Our hosting provider may keep standard server logs
          (such as IP address and pages requested) for security and reliability. Those logs
          don&rsquo;t contain your photo.
        </Block>

        <Block title="If this changes">
          If a future version adds accounts, analytics or online storage, this page will be updated
          first and will say what is collected, why and how to delete it.
        </Block>
      </div>

      <p className="mt-12 text-muted-foreground">
        Ready? <Link href="/create" className="font-semibold text-gold-300 underline-offset-4 hover:underline">Create your dancing Santa</Link>.
      </p>
    </main>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="mt-2 leading-relaxed text-muted-foreground">{children}</p>
    </section>
  );
}
