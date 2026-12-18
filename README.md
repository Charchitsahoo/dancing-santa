# Santa Dance Studio 🎅

Upload a face photo, pick a dance, and download a video of yourself as a dancing Santa.
Photos are processed entirely in the browser and never uploaded.

- Architecture and key decisions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Phase plan: [docs/ROADMAP.md](docs/ROADMAP.md)
- Testing: [docs/TESTING.md](docs/TESTING.md)
- Deploying to Vercel: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

## Requirements

- Node.js 20.9 or newer (22 LTS recommended)
- npm 10+

## Getting started

```bash
npm install
cp .env.example .env.local   # Windows PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with Turbopack |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | Generate route types and run `tsc --noEmit` |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm test` | Unit tests (Vitest) |
| `npm run check` | Typecheck, lint and test in one go |
| `npm run e2e:install` | One-time: download the Chromium browser Playwright uses |
| `npm run e2e` | End-to-end tests against a production build (builds and starts it for you) |
| `npm run verify` | Everything: check, build and e2e. Run this before deploying |

## Adding shadcn/ui components

The project is configured for shadcn/ui (`components.json`, new-york style, Radix):

```bash
npx shadcn@latest add dialog
```

## Fonts

Fraunces and Manrope are committed in `src/app/fonts` under the SIL Open Font License, so builds
never need to reach Google Fonts.
