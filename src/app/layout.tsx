import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { WinterCanvas } from "@/components/effects/winter-canvas";
import { FireworksCanvas } from "@/components/magic/fireworks-canvas";
import { MagicLayer } from "@/components/magic/magic-layer";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { SITE } from "@/config/site";
import "./globals.css";

// Variable fonts committed in src/app/fonts (SIL Open Font License), so builds never depend on
// Google Fonts being reachable. next/font preloads them and sets size-adjusted fallbacks,
// which prevents layout shift while they load.
const display = localFont({
  src: "./fonts/fraunces-latin-variable.woff2",
  variable: "--font-fraunces",
  weight: "100 900",
  display: "swap",
  fallback: ["Georgia", "serif"],
});

const body = localFont({
  src: "./fonts/manrope-latin-variable.woff2",
  variable: "--font-manrope",
  weight: "200 800",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} | ${SITE.tagline}`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title: `${SITE.name} | ${SITE.tagline}`,
    description: SITE.description,
  },
};

export const viewport: Viewport = {
  themeColor: "#06140e",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-gold-400 px-4 py-2 font-semibold text-forest-950 focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <MagicLayer />
        <FireworksCanvas />
        <WinterCanvas />
        <SiteHeader />
        <div className="flex flex-1 flex-col">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
