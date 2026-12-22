# Santa Dance Studio: Roadmap

Each phase ends with something you can run and check. The next phase starts only after approval.

| Phase | Delivers | Depends on |
| --- | --- | --- |
| 1. Architecture and setup | Project scaffold, design tokens, fonts, typed config for dances and backgrounds, shared types, error catalogue, byte-level file validation with tests, browser capability check, security headers | — |
| 2. Landing page and design system | Cinematic hero ("Your Face. Santa's Moves."), animated SVG Santa preview, dance showcase, how-it-works, festive footer, snowfall and string lights (CSS transforms, reduced-motion aware), privacy page, shared UI primitives | 1 |
| 3. Upload and face detection | `/create` flow shell with step indicator and in-memory session, consent gate, drag-and-drop and browse, preview and clear, MediaPipe loaded on demand and self-hosted, EXIF-correct decode, face alignment, face sprite, all upload and detection errors | 1, 2 |
| 4. Santa templates and compositing | Rigged Santa renderer, eight choreographed, beat-synced dances, five code-drawn backgrounds, dance selection page with live previews, customization page (background, dance, face position, scale and rotation), live composite preview | 3 |
| 5. Video generation and download | Render worker (OffscreenCanvas), WebCodecs H.264 + Mediabunny MP4, synthesised music track, progress, cancel and timeout, result page (play, pause, download, share, start again), optional ImageKit share links with delete | 4 |
| 6. Performance | Bundle analysis, lazy-loading audit, measured render times on desktop and phone, Lighthouse pass, caching headers for static assets | 5 |
| 7. Testing and deployment | Unit tests for alignment and rig maths, Playwright end-to-end test of the full flow with a fixture photo, cross-browser checks, Vercel deployment guide | 6 |

## Ready for later (not built in the MVP)

- **AI video providers**: implement `VideoGenerationProvider` (`src/types/render.ts`).
- **Video-based templates**: add a `VideoDanceRenderer` behind the Phase 4 renderer interface.
- **More dances**: add an entry in `src/config/dances.ts` and one motion module.
- **Accounts, history, contests**: would add Supabase. Nothing in the MVP assumes it.
