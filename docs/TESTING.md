# Testing

Three layers, each with a different job.

| Layer | Command | What it covers | Time |
| --- | --- | --- | --- |
| Static | `npm run typecheck` and `npm run lint` | Strict TypeScript, Next.js and accessibility lint rules | ~10 s |
| Unit | `npm test` | File validation by bytes, face alignment maths, tiling, rig poses, dances, fur and gradients, video timeline, audio synthesis, MP4 encoding | ~4 s |
| End to end | `npm run e2e` | The real app in a real browser, on a production build | ~1.5 min |

`npm run check` runs the first two. `npm run verify` runs all three plus the build.

## Running the end-to-end tests

```bash
npm install
npm run e2e:install    # once: downloads Chromium
npm run e2e            # builds, starts the app on port 3100, runs the tests
npm run e2e:report     # opens the HTML report after a failure
```

Two Chromium projects run by default: **desktop-chrome** and **mobile-chrome** (Pixel 7 size).
The full video test runs on desktop only, because encoding a video on an emulated phone in a test
runner proves little.

### What the e2e tests check

- **Pages**: landing page content and CTA, fur fade-in causes no layout shift, privacy page,
  friendly 404, security headers, face-detection files served as `application/wasm` with caching.
- **Upload**: studio steps redirect without a photo, consent is required, a real face is accepted,
  and these are rejected with a friendly message: a text file renamed `.jpg`, an empty file,
  a file over 10 MB, a GIF, and a photo with no face.
- **Video**: the whole journey. Upload, dance, customize, cancel, make the video, download it, check
  the file is a real H.264 MP4, play it in the page (720x1280, about 10 s), change a setting and
  regenerate, then Start again. It also checks that the video code is not downloaded before you ask
  for a video, and that the console has no errors.

The fixture photo is `e2e/fixtures/face.jpg` (public domain, see its README).

### Cross-browser

Chromium is the default. To include Firefox and Safari's engine (WebKit):

```bash
npx playwright install firefox webkit
# macOS/Linux:
E2E_ALL_BROWSERS=1 npm run e2e
# Windows PowerShell:
$env:E2E_ALL_BROWSERS="1"; npm run e2e
```

Expect the video test to fail in a browser without H.264 encoding. In that case the app is meant to
show "This browser can't make videos" instead, and you should confirm that by hand.

## Manual checklist (things automation can't judge)

Do this on a real phone and on your desktop, after each deploy.

- [ ] Landing page looks right and the Santa and string lights are animating.
- [ ] Upload a selfie, then a group photo (should say more than one face), then a landscape (no face).
- [ ] Each of the eight dances looks different and moves on the beat.
- [ ] Make a video. Progress moves. The result plays **with sound**.
- [ ] Download the MP4 and play it in your phone's gallery or WhatsApp.
- [ ] The Share button appears on a phone, and sharing sends the file.
- [ ] Turn on "reduce motion" in your OS: the page is calm and still works.
- [ ] Tab through the whole flow with the keyboard only.
- [ ] Open the browser's Network tab: your photo is never sent anywhere.

## Browser support

| Browser | Page and upload | Video |
| --- | --- | --- |
| Chrome, Edge (desktop and Android) | Yes | Yes (H.264 + AAC, or Opus) |
| Safari 17+ (macOS, iOS) | Expected | Expected, **not tested here** |
| Firefox | Expected | Depends on its WebCodecs H.264 encoder; otherwise a friendly message |

"Expected" means the code uses only standard APIs and checks for each one, but I could not run
those browsers myself. The manual checklist is how to confirm.
