# Deploying to Vercel

Santa Dance Studio is a standard Next.js app with no database, no storage and no secrets, so
deploying is just connecting the repository.

## Before you deploy

```bash
npm run verify
```

This runs type checks, lint, unit tests, a production build and the end-to-end tests.

## First deployment

1. Push to GitHub.
2. On vercel.com choose **Add New → Project**, then import the repository.
3. Leave the defaults: Framework **Next.js**, Build command `next build`, Install command `npm install`.
4. Environment variables: **none are required.** `NEXT_PUBLIC_SITE_URL` is optional. Vercel's own
   `VERCEL_PROJECT_PRODUCTION_URL` is used when it isn't set. Set it only when you add a custom domain.
5. Deploy.

If you already deployed after Phase 2, every push to `main` redeploys automatically.

## Why the build works without extra setup

- `npm install` runs `postinstall`, which copies MediaPipe's 15 MB WebAssembly file from
  `node_modules` into `public/mediapipe/wasm/`. That folder is gitignored on purpose, so the file
  is created on every build. Do not remove the `postinstall` script.
- The face model (`blaze_face_short_range.tflite`, 224 KB) is committed in `public/mediapipe/`.
- Fonts are committed, so builds never need Google Fonts.
- The Node version must be 20.9 or newer. In Vercel: Settings → General → Node.js Version → 22.x.

## What to check on the live site

Run the end-to-end tests against the deployed URL (no local server is started):

```bash
# macOS/Linux
E2E_BASE_URL=https://your-site.vercel.app npm run e2e
# Windows PowerShell
$env:E2E_BASE_URL="https://your-site.vercel.app"; npm run e2e
```

Then:

1. Work through the manual checklist in [TESTING.md](TESTING.md) on your phone.
2. Check headers: `curl -I https://your-site.vercel.app` should show `x-content-type-options: nosniff`,
   `x-frame-options: DENY` and a `permissions-policy`.
3. Check the face model is compressed in transit:
   `curl -sI -H "Accept-Encoding: br" https://your-site.vercel.app/mediapipe/wasm/vision_wasm_internal.wasm`
   should show `content-encoding: br` or `gzip`. (I only measured gzip locally, about 4 MB instead
   of 15 MB. Vercel's CDN is expected to compress it, but verify.)
4. Run Lighthouse in Chrome DevTools in an incognito window, mobile mode.

## Costs and limits

- Everything heavy runs in the visitor's browser, so serving cost is static files only.
- Each visitor who uses the studio downloads about 4 MB (compressed) for face detection, once,
  then the browser caches it for a day.
- No serverless functions are used.

## If something goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| "Face detection couldn't start" on the live site | The wasm file is missing from the deployment | Check the build log shows `[mediapipe] copied ...`; make sure `postinstall` still exists |
| Build fails on `next typegen` | Old Node version | Set Node 22.x in Vercel |
| Video says "This browser can't make videos" | The visitor's browser has no H.264 encoder | Expected on some browsers. Suggest Chrome or Edge |
| Old page after a deploy | Browser cache | Hard refresh; assets are fingerprinted so this is rare |

## Not included, on purpose

Sharing links (ImageKit or similar) were not built. Sharing works through the phone's own share
sheet where the browser supports sharing files, and otherwise through Download. Adding links later
would need a storage service and a deletion policy, which changes the privacy promise on the
privacy page.
