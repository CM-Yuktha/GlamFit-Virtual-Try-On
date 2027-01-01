# GlamFit

**Your style. Without the what-ifs.**

A full-stack virtual styling application with a photo-first workflow, real account authentication, two AI-backed try-on studios, and a private cloud lookbook.

![GlamFit landing page](docs/screenshots/home.webp)

## The experience

**Home → Sign in → Choose a studio → Your photo → Your style → Your look → Save / download**

- **Makeup studio:** upload or capture a selfie; layer lipstick, blush, eyeshadow, and foundation together in one pass, start from one-click presets (_Natural Glow_, _Classic Red_, _Evening Glam_), or pick any custom hex color and intensity.
- **Wardrobe studio:** upload a photo, choose a curated catalog garment (resolved server-side) or upload your own garment photo with a description, and generate fresh variations with IDM-VTON.
- **Shared workflow:** validated uploads, explicit elapsed-time progress stages, cancellation, useful errors, retry without losing choices, and **Before / Split / After** comparison with an accessible draggable divider.
- **Real accounts:** email/password sign-up, email confirmation, sign-in, password recovery, session refresh, and protected pages/API routes with per-user rate limiting.
- **Private lookbook:** save original/result pairs to Supabase, filter by studio (_All / Makeup / Wardrobe_), inspect saved shade/seed metadata, reopen settings directly in a studio, download with descriptive filenames, and delete with inline confirmation.
- **Responsive interface:** dark editorial identity (`src/styles/`), consistent navigation, keyboard-accessible controls, visible focus states, and full reduced-motion support (including disabling background particles).

## Stack

| Layer             | Technology                                                    |
| ----------------- | ------------------------------------------------------------- |
| Web               | Next.js 16 App Router, React 19, TypeScript                   |
| Styling           | Tailwind CSS 4 + modular CSS stylesheets (`src/styles/`)      |
| Identity & data   | Supabase Auth, PostgreSQL row-level security, private Storage |
| Makeup inference  | FastAPI, MediaPipe, OpenCV, NumPy, Pillow                     |
| Garment inference | Hugging Face IDM-VTON through the Gradio client               |
| Verification      | ESLint, TypeScript, Vitest, Playwright, Python unittest       |

## Run locally

Use **Node.js 24** and **Python 3.11**.

```bash
npm install
```

Follow **[docs/SETUP.md](docs/SETUP.md)** to connect Supabase, run the SQL migration, configure email redirects, and install the Python dependencies. Merge `.env.example` into your local configuration if `.env.local` already exists.

```bash
npm run dev
```

- Website: <http://localhost:3000>
- Image service: <http://127.0.0.1:8000/health>

`npm run dev` (also `npm run dev:all`) starts the website and the local makeup service together. It reuses a running service and skips local Python startup for an external `ML_SERVICE_URL`. Use `npm run dev:web` or `npm run dev:ml` to run either part separately.

The homepage renders without Supabase settings. Studios require a real session; the sign-in page displays setup guidance until the project is connected.

## Architecture

```mermaid
flowchart LR
  Browser[React studio / lookbook] --> Auth[Supabase Auth]
  Browser --> Next[Authenticated + Rate-Limited Next.js API routes]
  Next --> Makeup[FastAPI + MediaPipe]
  Next --> Garments[Gradio + IDM-VTON]
  Browser --> DB[(Supabase PostgreSQL / RLS)]
  Browser --> Storage[Private Supabase Storage]
```

```text
src/
  app/
    (workspace)/        Protected studio selection, makeup, wardrobe, lookbook
    (loginsignup)/      Account forms
    auth/               Email confirmation and PKCE callbacks
    api/                Authenticated, rate-limited inference adapters
  components/
    auth/               Sign-in, registration, recovery form
    studio/             Shared upload, multi-layer/garment controls, split comparison, result UI
    looks/              Saved-look cards with metadata, reopen links, and delete confirmation
    layout/             Brand, Footer, LiquidGlass
    segments/           Site navigation
  hooks/                Studio orchestration and camera lifecycle
  lib/
    auth/               Verified server identity and safe redirect destinations
    supabase/           Browser/server clients and database types
    studio/             Types, catalog, presets, state transitions, image helpers, API client
    looks/              Cloud save/delete operations
    server/             Bounded remote inference/image helpers and per-user rate limiter
  styles/               Modular CSS (base, landing, auth, studio, responsive)
  proxy.ts              Cookie refresh and early route protection
supabase/migrations/    Lookbook schema, RLS, private bucket policies
ml-service/             Face detection, EXIF transpose, and multi-layer makeup processing
tests/                  Unit/API tests and isolated desktop/mobile browser flows
docs/                   Setup, architecture decisions, portfolio presentation
```

See **[architecture decisions](docs/ARCHITECTURE.md)**

## Checks

```bash
npm run check             # Lint, generated route types, typecheck, unit/API tests
npm run format:check      # Prettier formatting check
npm run build             # Production build
npx playwright install chromium
npm run test:e2e          # Desktop and mobile browser flows
```

Python checks on Windows:

```powershell
venv\Scripts\python.exe -m pip install -r ml-service/requirements-dev.txt
venv\Scripts\python.exe -m unittest discover -s ml-service/tests
```

Browser tests use an isolated local Supabase Auth/PostgREST/Storage fixture and mock generated images by default. With the Python dependencies installed, set `E2E_LOCAL_MAKEUP=1` before running `npm run test:e2e` to test `npm run dev` with real makeup processing on a bundled portrait. This uses a separate local service on port 54330.

Unit/API tests cover authorization, rate limiting, validation, multi-layer composition, server-side catalog resolution, failure handling, state transitions, and remote-image restrictions. Live email delivery, Supabase RLS policies, persistence, and public model availability require configured services; the local fixture does not verify those services.

## Inference API

Both endpoints require a verified session, enforce per-user sliding-window rate limits (configurable via `RATE_LIMIT_MAKEUP_MAX` and `RATE_LIMIT_CLOTHES_MAX`), and return:

```json
{ "success": true, "result_image": "data:image/jpeg;base64,..." }
```

Failures return `{ "error": "Actionable message" }` with an appropriate HTTP status (`400`, `401`, `413`, `422`, `429`, `502`, `503`, `504`).

| Endpoint            | Multipart fields                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `POST /api/makeup`  | `image`, `makeup_type`, `color`, `intensity`, optional `layers` (JSON array of 1–4 unique effects)           |
| `POST /api/clothes` | `person_image`, optional `seed`, plus either `garment_id` (catalog) or `cloth_image` + `garment_description` |

Images are limited to 5 MB, JPG/PNG/WebP. The browser normalizes photos to JPEG with a maximum dimension of 1600px, and the Python service applies EXIF orientation transposition defensively. Makeup requests time out after 35 seconds; wardrobe requests after 110 seconds. Cancel stops waiting for a result; remote providers may continue an already-started inference.

## Current boundaries

- A generated preview is an approximation and does not promise exact real-world color or garment fit.
- The public Hugging Face Space can sleep, queue, throttle, or become unavailable; synchronous 110s wardrobe calls require a host that allows long Node runtimes (or moving to an external durable job queue for serverless free tiers).
- Built-in rate limiting uses per-process memory; for multi-instance production deployments, swap `src/lib/server/rate-limit.ts` to a shared store (e.g., Redis).
- Saved looks require the Supabase migration and Storage policies. Draft photos stay in memory and are cleared on navigation/reload until explicitly saved.

## Credits

- [IDM-VTON](https://github.com/yisol/IDM-VTON), Choi et al., 2024: garment inference through [yisol/IDM-VTON](https://huggingface.co/spaces/yisol/IDM-VTON).
- [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/guide): face landmarks and segmentation.
- Supabase, Next.js, React, FastAPI, and the open-source libraries listed in the dependency manifests.
