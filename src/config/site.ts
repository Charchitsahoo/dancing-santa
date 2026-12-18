/**
 * Site-wide settings. Only NEXT_PUBLIC_* variables are readable in the browser,
 * and this file holds no secrets.
 */
function resolveSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  // Set automatically by Vercel on every deployment.
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}

export const SITE = {
  name: "Santa Dance Studio",
  tagline: "Your Face. Santa's Moves.",
  description:
    "Put your face on a dancing Santa and download a festive video to share. Photos are processed on your device.",
  url: resolveSiteUrl(),
} as const;
