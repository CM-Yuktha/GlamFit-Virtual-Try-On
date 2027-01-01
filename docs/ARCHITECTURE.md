# Architecture decisions

## Consistent user journey

Both studios use `components/studio/Studio.tsx` and the same three steps: photo, style, result. Route components choose the mode and can pre-populate validated settings from URL query parameters (used by Lookbook’s **Try in studio** action). The catalog, palette, and multi-layer presets live in `lib/studio/catalog.ts`; neither is embedded inside request/UI code.

`studioReducer` enforces progression. Without a photo, styling is unavailable; without a result, comparison is unavailable. Editing the source or settings invalidates the previous result. `useStudio` coordinates requests and compares each response to the current AbortController, so a late response cannot replace a newer editor state. Retries keep the photo and settings. Generated results store a snapshot of the settings that produced them, and `Comparison` supports Before, After, and a pointer/keyboard-accessible Split curtain view.

## Identity & protection boundary

- `proxy.ts` refreshes cookie-based sessions with Supabase and performs early route redirects while keeping cookieless public requests cacheable.
- The workspace layout verifies the user independently on the server.
- Each inference handler calls `requireApiUser` and `checkRateLimit` before reading multipart data or contacting a model. A page redirect alone is not API authorization.
- The browser never receives the Hugging Face token, internal ML service key, or a Supabase service-role key.
- Auth callbacks restrict post-login navigation to known internal destinations.
- Responses involving session state or protected routes are marked `private, no-store`.

## Inference boundary

The client sends `FormData` to a same-origin Next.js route. Route adapters validate the contract, construct clean outbound requests, log upstream failures server-side, and return the same `{ success, result_image }` shape. For curated wardrobe garments, the browser sends only `garment_id` and the server reads the allowlisted catalog file from disk; custom garment uploads send `cloth_image` and `garment_description`. Remote garment output is fetched with host/type/size restrictions and materialized as an image data URL; comparison/download does not rely on browser CORS access to a temporary Gradio URL.

FastAPI remains responsible for EXIF-aware image decoding, facial landmarks, inner-mouth cavity masking, vectorized eyeshadow gradients, and ordered multi-layer makeup blending (`foundation → blush → eyeshadow → lipstick`). Input dimensions are bounded and CPU inference runs in a worker thread behind a semaphore because the shared MediaPipe instances are not concurrent processors. Health checks remain responsive during inference. A shared server-side key protects the ML service when deployed independently, and the Docker image runs as a non-root user with a container healthcheck.

## Persistence boundary

`looks` stores a UUID, owner, title, studio, pure-JSON settings snapshot (`serializeSettings`), source/result storage paths, and creation time. The migration ties paths to the same user and look UUID. Table RLS and Storage policies enforce ownership independent of frontend UI.

Saving uploads two normalized JPEGs then inserts metadata; failed writes attempt to clean up uploaded files. Saving the same result again checks its UUID rather than creating another entry. Deletion requires an inline confirmation step in the UI, removes images before metadata, and reports partial failure so the operation can be retried. Storage and PostgreSQL are separate APIs, so these operations are not a cross-service transaction; a production-scale extension could use server-side jobs for reconciliation.

The lookbook supports studio filtering (`all`, `makeup`, `clothes`), queries a page of 12 records, and creates one-hour signed preview URLs. Drafts exist only in memory until explicitly saved.

## Presentation and performance

- App Router pages handle server-side identity, prefill parsing, and lookbook queries.
- Client components handle forms, media devices, studio state, and comparison.
- Modular CSS stylesheets (`src/styles/{base,landing,auth,studio,responsive}.css`) define the dark editorial visual language on top of shared CSS tokens.
- Page content is available immediately, without waiting for a particle engine.
- A single shared tsParticles snow background sits behind the site at a 45fps cap and disables/destroys itself dynamically when `prefers-reduced-motion: reduce` is active.
- `MotionProvider` lazy-loads the lightweight `domAnimation` bundle and respects reduced-motion preferences; `LiquidGlass` skips reduced-motion/transparency environments and builds downscaled displacement maps.
- Blob URLs (user photos and custom garments) are released when replaced/unmounted; camera tracks close on cancellation/unmount, including late permission responses.

## Verification boundaries

- Vitest exercises forbidden step transitions, stale/cancelled result handling, image/layer/seed validation, settings serialization and deep-link restoration, redirect restrictions, anonymous API rejection, per-user rate limits, server-side catalog resolution, provider failures, and remote image constraints.
- Playwright exercises a production build in `.next-test` on port 3100, with real browser routing and forms against an isolated local Supabase Auth/PostgREST/Storage protocol fixture on port 54329. Inference is mocked, allowing reliable photo-first, multi-layer makeup, custom garment, split comparison, lookbook save/filter/confirm-delete, cancellation, and retry tests on desktop and mobile.
- Python unittest exercises the service key, image/layer validation, EXIF transposition, happy-path processing across all four makeup effects and multi-layer stacking, recoverable no-face behavior, and 500 error redaction.
- A real Supabase project is needed to verify email delivery, token refresh against the provider, RLS isolation, and persistent storage. Public-model image quality/availability is an integration concern, not something a mocked browser result demonstrates.
