# GlamFit

GlamFit is a virtual styling app with two AI-powered experiences:

- Makeup try-on (lipstick, blush, eyeshadow, foundation) using a local FastAPI + MediaPipe service.
- Clothes try-on using the IDM-VTON Hugging Face Space through the Gradio client.

The frontend is built with Next.js App Router and provides an interactive visual flow:

Landing -> mode selection -> try-on studio -> before/after comparison.

## Tech Stack

### Frontend

- Next.js 15 (App Router)
- React 19 + TypeScript
- Tailwind CSS 4
- Framer Motion + GSAP
- tsParticles (snow background preset)

### Backend / AI

- FastAPI (Python service in `ml-service/`)
- MediaPipe Face Mesh + Selfie Segmentation
- OpenCV + NumPy + Pillow
- Gradio JS client (`@gradio/client`) for IDM-VTON

## Features

### Makeup Studio

- Upload photo or capture from webcam.
- Supported makeup types:
	- lipstick
	- blush
	- eyeshadow
	- foundation
- Color palette and intensity slider.
- Before/After toggle.
- Save and revisit previous looks (localStorage).

### Clothes Studio

- Browse a curated dress catalog from `public/dresses/`.
- Upload person image and run virtual garment transfer.
- Uses Hugging Face IDM-VTON (`yisol/IDM-VTON`).
- Before/After view with processing state feedback.

## Project Structure

```text
glamfit/
|- src/
|  |- app/
|  |  |- page.tsx                      # Landing page
|  |  |- (select)/select/page.tsx      # Mode selection
|  |  |- (tryon)/tryon/page.tsx        # Makeup flow page
|  |  |- (clothes)/clothes/page.tsx    # Clothes flow page
|  |  |- (loginsignup)/loginsignup/page.tsx
|  |  |- api/
|  |  |  |- makeup/route.ts            # Proxy to ml-service /process/makeup
|  |  |  |- clothes/route.ts           # Gradio IDM-VTON inference route
|  |
|  |- components/
|  |  |- tryon/TryOnStudio.tsx
|  |  |- clothes/ClothesStudio.tsx
|  |  |- backgrounds/snowbackground.tsx
|  |  |- segments/...
|  |  |- UI/...
|
|- public/
|  |- dresses/                         # Garment assets
|  |- accessories/
|
|- ml-service/
|  |- app.py                           # FastAPI + makeup processing pipeline
|  |- requirements.txt
|  |- README.md
|
|- package.json
|- next.config.ts
```

## How It Works

### Makeup Flow

1. Browser sends a multipart form to `POST /api/makeup`.
2. Next.js route forwards request to `POST /process/makeup` in the FastAPI service.
3. MediaPipe detects facial landmarks.
4. Selected makeup algorithm applies soft masks and color blending.
5. Service returns base64 image URL.
6. Frontend renders before/after preview.

### Clothes Flow

1. Browser sends person image + selected dress to `POST /api/clothes`.
2. Next.js route connects to Gradio Space `yisol/IDM-VTON`.
3. Inference runs remotely and returns generated output image URL.
4. Frontend displays result with comparison toggle.

## Setup

### 1. Prerequisites

- Node.js 18+ (recommended 20+)
- npm
- Python 3.10 or 3.11
- Windows users: optional helper script `install-pyenv-win.ps1`

### 2. Install frontend dependencies

```bash
npm install
```

### 3. Install ML service dependencies

```bash
py -m pip install -r ml-service/requirements.txt
```

### 4. Configure environment variables (optional but recommended)

Create `.env.local` in project root:

```env
ML_SERVICE_URL=http://localhost:8000
HUGGINGFACE_TOKEN=hf_xxxxxxxxxxxxxxxxxxxxx
```

Notes:

- `ML_SERVICE_URL` defaults to `http://localhost:8000` if omitted.
- `HUGGINGFACE_TOKEN` is optional for public access but recommended for stability/rate limits.

### 5. Run the app

Run both frontend and ML backend together:

```bash
npm run dev:all
```

Or run separately:

```bash
npm run dev
npm run dev:ml
```

### 6. Open in browser

- Frontend: http://localhost:3000
- ML service health check: http://localhost:8000/health

## Available Scripts

In `package.json`:

- `npm run dev` -> Next.js dev server
- `npm run dev:ml` -> FastAPI service with reload
- `npm run dev:all` -> run both concurrently
- `npm run build` -> production build
- `npm run start` -> start production server
- `npm run lint` -> ESLint checks

## API Reference

### Frontend Routes

#### `POST /api/makeup`

Form fields:

- `image` (file)
- `makeup_type` (`lipstick` | `blush` | `eyeshadow` | `foundation`)
- `color` (hex, e.g. `#e91e8c`)
- `intensity` (0.0 to 1.0)

Returns:

```json
{
	"success": true,
	"makeup_type": "lipstick",
	"result_image": "data:image/jpeg;base64,..."
}
```

#### `POST /api/clothes`

Form fields:

- `person_image` (file)
- `cloth_image` (file)
- `garment_description` (string)

Returns:

```json
{
	"result_url": "https://..."
}
```

### ML Service Route

#### `GET /health`

Returns service status/version.

#### `POST /process/makeup`

Same form contract as `POST /api/makeup`.

## Important Notes

- Makeup inference is local and requires the Python service running.
- Clothes inference is remote and depends on Hugging Face Space availability.
- CORS in `ml-service/app.py` currently allows `http://localhost:3000`.
- Uploaded images over 5 MB are rejected by the makeup endpoint.
- Next server action body size is increased to 10 MB in `next.config.ts`.

## Troubleshooting

### Makeup request fails with connection error

- Confirm FastAPI is running on port 8000.
- Check `ML_SERVICE_URL` in `.env.local`.
- Open `http://localhost:8000/health` in browser.

### "No face detected" from ML service

- Use a clear, frontal, well-lit face photo.
- Avoid heavy occlusions (hands, masks, sunglasses).

### Clothes try-on takes long or fails

- This path calls a remote model and can take 30-60 seconds.
- Add a valid `HUGGINGFACE_TOKEN` to improve reliability.
- Verify selected dress assets exist under `public/dresses/`.

### Module install issues on Windows

- Ensure Python version is compatible with MediaPipe.
- Use a fresh venv if dependency resolution fails.

## Current Limitations

- Login/Signup UI is present but not connected to a real auth backend.
- Garment catalog is static (local image set).
- Saved makeup looks are browser-local only.

## Future Improvements

- Add persistent user accounts and cloud-synced saved looks.
- Add accessory overlays and outfit recommendations.
- Add request queue/progress updates for remote clothes inference.
- Add automated tests for API contracts and UI flows.

---

For backend-specific details, see `ml-service/README.md`.
