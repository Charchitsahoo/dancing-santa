# Santa Dance Studio: Architecture

## The short version

Everything runs in the visitor's browser. The photo is never uploaded. Face detection,
compositing and MP4 encoding all happen on the device, so there are no server render costs
and no waiting on a network round trip. The server only serves static files, plus one optional
route for hosted share links.

```
 photo ──► validate (bytes) ──► decode + downscale ──► detect face (MediaPipe, WASM)
                                                              │
                                                              ▼
                                               face sprite (aligned, feathered mask)
                                                              │
   dance + background + adjustments ──────────────────────────┤
                                                              ▼
                     live preview (main thread, requestAnimationFrame, 360×640)
                                                              │  "Generate"
                                                              ▼
              Web Worker: OffscreenCanvas renders every frame at 720×1280
                    └─► WebCodecs H.264 encoder ─► Mediabunny MP4 muxer
                                                              │
                                                              ▼
                                    MP4 Blob ─► play · download · Web Share
```

## Decision 1: A rigged, code-drawn Santa instead of pre-rendered video templates

The brief suggests pre-rendered transparent or chroma-key Santa videos. That approach needs
two things we don't have: licensed footage of five Santa dances, and a per-frame head-tracking
file for every clip so the face can follow the head. Without the tracking data, the face drifts
off the head whenever the dancer moves.

So the MVP uses a **2D rigged Santa** instead: body parts drawn as vector paths (torso, arms,
legs, belly, hat, beard), animated by beat-synced pose curves, and drawn on Canvas 2D.

| | Rigged Santa (chosen) | Pre-rendered video |
| --- | --- | --- |
| Face lands on the head | Exactly. The rig knows the head transform every frame | Needs a per-frame tracking file |
| Assets to download | A few KB of code per dance | Several MB of video per dance |
| Output resolution | Any | Fixed by the footage |
| Rendering in a worker | Simple (draw calls on OffscreenCanvas) | Needs video decoding in the worker |
| Look | Stylised cartoon | Live action or 3D |

The rig sits behind a `DanceRenderer` interface (Phase 4). A `VideoDanceRenderer` that plays an
alpha WebM plus a head-track JSON file can be added later behind the same interface, and nothing
in the UI changes.

The same Santa artwork (SVG path data) is reused by the landing-page animation (Phase 2) and the
canvas renderer (Phase 4), so the hero preview and the real output match.

## Decision 2: How the face is placed on Santa

1. **Validate** the file by size and by its leading bytes (`src/lib/validation`). Done in Phase 1.
2. **Decode** with `createImageBitmap(file, { imageOrientation: "from-image" })` so phone photos
   aren't sideways, and downscale to a 1024 px long edge.
3. **Detect** with MediaPipe Face Detector (BlazeFace short range). It returns a box plus six
   landmarks: two eyes, nose tip, mouth and both ears.
   - 0 faces: `NO_FACE`. More than 1: `MULTIPLE_FACES`. Both are friendly messages, not crashes.
4. **Align**: the eye line gives the head's roll angle, and the distance between the eyes gives
   the scale. Both are steadier than the bounding box.
5. **Cut out**: crop a square around the face, rotate it upright, and apply a soft elliptical
   alpha mask. The result is a 512×512 "face sprite" with the midpoint between the eyes at a known
   spot.
6. **Composite**: each frame, the rig gives the head's position, rotation and squash. The sprite
   is drawn there, and then Santa's hat and beard are drawn on top. The hat hides the crop edge at
   the forehead, which is what makes the result look attached instead of pasted on.
7. **Correct**: the customization page stores a `FaceAdjustment` (offset, scale, rotation)
   relative to the automatic placement, so a reset is always one click.

**Consent:** the upload area stays disabled until the consent box is ticked. Detection can then
start the moment a valid photo is chosen, which satisfies both "consent before processing" and
"detect immediately".

## Decision 3: Video encoding without a server

- **WebCodecs `VideoEncoder`** encodes H.264 using the device's hardware encoder where there is one.
- **Mediabunny** muxes the encoded frames into an MP4. It is the maintained successor to
  `mp4-muxer` (same author), it tree-shakes, and it is pure TypeScript.
- Rendering and encoding run in a **Web Worker** on an `OffscreenCanvas`, so the page stays
  responsive and the progress bar keeps moving.
- Frames are rendered as fast as the device can encode them, not in real time. A 10 s clip is
  300 frames. How long that takes depends on the device. Phase 6 measures it, and the UI shows real
  progress rather than a promise.
- **Music**: a festive track is synthesised in the browser with `OfflineAudioContext` from a
  public-domain melody, then encoded with WebCodecs `AudioEncoder`. If the browser can't encode
  audio, the video is exported silent and the UI says so.
- **Unsupported browser**: the capability check (Phase 1) blocks generation up front with a clear
  message, instead of failing halfway through.

**Remotion is not used.** It is built for server or CLI rendering of React video compositions.
That would add cost and latency here, and its license requires a paid company license for larger
for-profit teams. WebCodecs and Mediabunny do the same job in the browser for free.

## Decision 4: Low latency

- No server round trips for the core flow. No database. No image upload.
- Heavy code is loaded only when needed: MediaPipe (WASM, about 15 MB, roughly 4 MB gzipped, cached after the first visit) loads when the
  upload page mounts and warms up while the user reads the consent text. Mediabunny loads only
  when "Generate" is pressed.
- Only the selected dance's motion module is imported (`import()` per dance).
- MediaPipe's WASM and model files are copied from `node_modules` into `public/` at build time.
  The versions always match, they are served from Vercel's CDN with immutable caching, and no
  third-party CDN is involved.
- The live preview renders at half resolution. Full resolution is used only for the export.
- Server Components by default. Client Components only for interactive islands.

## Decision 5: Server, storage and privacy

- Photos never leave the device, so there is nothing to store, persist or delete for them.
- The shared validator (`validateImageFile`) runs in Node too, so any future route that accepts an
  image applies identical rules.
- **Optional hosted share links** (Phase 5, only if wanted): a Route Handler validates the MP4
  (signature and size), uploads it to ImageKit with server-only keys, and returns a link. A matching
  DELETE route lets the creator remove it. Without this feature, sharing uses the Web Share API
  (native share sheet on phones) and download.
- Supabase is not needed: there are no accounts and no history in the MVP.
- Security headers are set in `next.config.ts`.

## Folder structure (final shape)

Files marked (P1) exist now. The others are added in the phase shown.

```
santa-dance-studio/
├── docs/
│   ├── ARCHITECTURE.md                (P1)
│   └── ROADMAP.md                     (P1)
├── public/
│   └── mediapipe/                     (P3, copied at build: wasm + face model)
├── scripts/
│   └── copy-mediapipe-assets.mjs      (P3)
├── src/
│   ├── app/
│   │   ├── fonts/                     (P1, self-hosted variable fonts + licences)
│   │   ├── layout.tsx                 (P1)
│   │   ├── page.tsx                   (P1, becomes the landing page in P2)
│   │   ├── globals.css                (P1, design tokens)
│   │   ├── privacy/page.tsx           (P2)
│   │   ├── create/
│   │   │   ├── layout.tsx             (P3, studio shell + step indicator + session provider)
│   │   │   ├── page.tsx               (P3, upload + consent)
│   │   │   ├── dance/page.tsx         (P4)
│   │   │   ├── customize/page.tsx     (P4)
│   │   │   └── result/page.tsx        (P5)
│   │   └── api/share/route.ts         (P5, optional: ImageKit upload + delete)
│   ├── components/
│   │   ├── ui/                        (P1 button; more shadcn parts as needed)
│   │   ├── system/browser-support.tsx (P1)
│   │   ├── landing/                   (P2: hero, showcase, how-it-works, footer)
│   │   ├── effects/                   (P2: snowfall, string lights)
│   │   └── studio/                    (P3–P5: dropzone, dance cards, editor, player)
│   ├── config/                        (P1: site, limits, dances, backgrounds)
│   ├── features/
│   │   ├── face/                      (P3: detector loader, alignment, sprite maker)
│   │   ├── santa/                     (P4: artwork, rig, dance motions, scene renderer)
│   │   └── video/                     (P5: render worker, encoder, audio, local provider)
│   ├── hooks/                         (P3+: use-face-detection, use-render-job, …)
│   ├── lib/
│   │   ├── capabilities.ts            (P1)
│   │   ├── errors.ts                  (P1)
│   │   ├── utils.ts                   (P1)
│   │   └── validation/                (P1: image signature + file validator + tests)
│   └── types/                         (P1: media, face, dance, render)
├── components.json                    (P1, shadcn config)
├── next.config.ts                     (P1)
├── vitest.config.mts                  (P1)
└── .env.example                       (P1)
```

`features/*` hold the face, compositing and video logic. They import nothing from React or
`components/`, so they can be tested alone and moved into a worker without changes.

## Dependencies

| Package | Phase | Why |
| --- | --- | --- |
| next 16.5, react 19.3, typescript 5 | 1 | Framework |
| tailwindcss 4 + @tailwindcss/turbopack | 1 | Styling |
| radix-ui, class-variance-authority, clsx, tailwind-merge, tw-animate-css | 1 | shadcn/ui building blocks |
| lucide-react | 1 | Icons |
| motion (Framer Motion's current package) | 1 (used from 2) | UI transitions |
| vitest | 1 | Unit tests |
| @mediapipe/tasks-vision | 3 | Face detection |
| mediabunny | 5 | MP4 muxing |
| imagekit (server SDK) | 5, optional | Hosted share links |

## Phase 3 decisions (what changed from the plan above)

- **Detection runs on the main thread, not in a Web Worker.** One BlazeFace pass takes about
  10 to 50 ms after the model is loaded, and WebAssembly compiles off-thread already, so the page
  stays responsive. MediaPipe's loader also doesn't work cleanly in module workers. Workers are
  kept for Phase 5, where rendering hundreds of frames genuinely needs one.
- **Self-hosted model with metadata added.** MediaPipe Tasks needs input-normalisation metadata in
  the model file. The official file is hosted on a Google storage domain, so the repo ships the same
  BlazeFace short-range weights (Apache 2.0) with that metadata added. See `public/mediapipe/NOTICE.txt`.
  The WebAssembly runtime is copied from `node_modules` on `npm install` (`scripts/copy-mediapipe-assets.mjs`).
- **Small faces:** the short-range model misses faces smaller than about 10% of the frame. If the
  first pass finds nothing, `detectFacesThorough` scans overlapping zoomed-in tiles. Tile results need
  75% confidence because zoomed texture can score about 50% (a spoon reflection did in testing).
- **Several faces:** a second face only counts if it is confident and at least 30% of the main face's
  area. The user can also continue with the largest face.
- **Session state** lives in `StudioProvider` in `app/create/layout.tsx`, so it survives moving between
  steps. It's in memory only: leaving `/create` frees the photo URL and all bitmaps.
- **Consent gates processing.** Unticking consent removes the photo immediately.

## Phase 5: video generation

- `src/features/video/encode.ts` renders every frame with the same `createStageRenderer` the preview
  uses, so the video matches what you saw. Frames go to a WebCodecs H.264 encoder, and
  [Mediabunny](https://mediabunny.dev) (MPL-2.0) packs them into an MP4 in memory. Output is
  720x1280, 30 fps, 4 Mbps.
- It runs in a **module Web Worker** (`render-worker.ts`) on an `OffscreenCanvas`; the page stays
  at 60 fps while it works. `local-provider.ts` is the page-side half: it hands the worker a
  *copy* of the face sprite (the preview keeps its own), reports progress, and **cancels by
  terminating the worker**. A 3-minute timeout means nothing spins forever.
- The provider is loaded with a dynamic `import()` only when "Make my video" is pressed, so the
  video code is never downloaded by anyone who only browses.
- **Soundtrack** (`audio.ts`): synthesized in plain JavaScript (drums, bass, bell notes; one groove
  per dance, all original), because the Web Audio API does not exist in workers. It is encoded as
  AAC; if the browser has no AAC encoder, Opus-in-MP4 is used; if neither exists the video is
  silent and the result page says so.
- Studio state (`StudioProvider`) holds the video and its object URL. Any change to the photo,
  dance, background or face adjustment discards it (and aborts a running render), so a stale
  video can never be shown. URLs are revoked on discard and on leaving `/create`.
- Sharing: Web Share API with the file where the browser supports it (the button only appears
  then); otherwise download. Nothing is uploaded anywhere. No ImageKit, no server storage.

## Phase 6: performance

Measured first, then fixed. The realistic Santa made two things much heavier, and both were fixed.

| Measure | Before | After |
|---|---|---|
| Landing HTML (gzip) | 267 KB | 24 KB |
| Canvas frame cost at 720 px | 28-31 ms | 9-11 ms |
| `npm run check` time | ~25 s | ~10 s |

- **Sprite rig** (`features/santa/sprites.ts`): the rigid parts (legs, arms, body, head) are painted once
  into offscreen canvases and stamped with `drawImage` each frame. Only the head is repainted, and only
  when the face, skin tone or adjustment changes. The vector path remains as the fallback and for tests.
- **Landing fur**: the fur strokes are defined once and reused with `<use>`. They are added after the page
  is idle (`santa-fur.tsx`) and fade in, so first paint does not wait for them.
- **Server-rendered Santa**: `SantaArt` has no hooks. The showcase receives it as a prop.
- **Tests**: the audio sample check is one assertion instead of 400,000.
- **Left alone on purpose**: React and Next account for about 155 KB gzip of the JavaScript, which is the
  framework floor. MediaPipe (about 150 KB JS plus a 15 MB wasm file) and the video code load only when used.

## Phase 7: testing and deployment

- `e2e/` holds Playwright tests that run against a production build. See [TESTING.md](TESTING.md).
- Added `src/app/not-found.tsx` and `src/app/error.tsx` so a bad link or an unexpected error never
  shows a bare framework page.
- `docs/DEPLOYMENT.md` is the Vercel guide. No environment variables are required.
