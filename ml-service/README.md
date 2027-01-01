# GlamFit ML Service

FastAPI service powering GlamFit makeup try-on.

This service receives a face image plus single or multi-layer makeup parameters and returns a processed image as a base64 data URL.

## Stack

- FastAPI + Uvicorn
- MediaPipe Face Mesh
- MediaPipe Selfie Segmentation
- OpenCV + NumPy + Pillow

## Endpoints

### `GET /health`

Health/status endpoint.

Example response:

```json
{
  "status": "ok",
  "service": "GlamFit ML",
  "version": "2.1.0"
}
```

### `POST /process/makeup`

Processes one face image with either a single makeup effect or a multi-layer stack.

Form fields:

- `image`: image file (`jpeg`, `png`, `webp`)
- `makeup_type`: `lipstick` | `blush` | `eyeshadow` | `foundation` (single-layer mode)
- `color`: hex color string (example `#e91e8c`)
- `intensity`: float from `0.0` to `1.0` (default `0.7`)
- `layers` (optional): JSON array of 1–4 unique `{ "makeup_type", "color", "intensity" }` objects; applied in natural order (`foundation → blush → eyeshadow → lipstick`) in a single face-mesh pass.

Validation behavior:

- Invalid makeup type, color, intensity, or `layers` JSON -> `400`
- Invalid or missing `X-API-Key` when `ML_SERVICE_API_KEY` is configured -> `401`
- Image too large (>5 MB) -> `413`
- No detectable face -> `422`

Example success response:

```json
{
  "success": true,
  "makeup_type": "foundation",
  "applied_layers": ["foundation", "blush", "lipstick"],
  "result_image": "data:image/jpeg;base64,..."
}
```

## Makeup Effects

- **Lipstick:** soft outer-lip mask with inner-mouth cavity exclusion (preserves glossy lip highlights while excluding teeth), Lab-space blending, and micro-texture preservation.
- **Blush:** bilateral cheek region tint with heavy diffusion in Lab space.
- **Eyeshadow:** brow-to-lash region blending with eyeball exclusion and vectorized NumPy vertical falloff.
- **Foundation:** segmented face oval tinting with eye/mouth exclusion and glare suppression.

## Setup

### 1. Install dependencies

From project root:

```bash
venv\Scripts\python.exe -m pip install -r ml-service/requirements.txt
```

Or inside this folder:

```bash
python -m pip install -r requirements.txt
```

### 2. Run the service

From the project root, `npm run dev` starts both the web app and the local makeup service. To start just the service:

```bash
npm run dev:ml
```

From `ml-service/`:

```bash
python -m uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

### 3. Verify

Open:

- http://localhost:8000/health

## Service boundary

The browser calls the authenticated Next.js `/api/makeup` route. Next.js calls this service server-to-server, so browser CORS is not needed.

For deployment, set `ML_SERVICE_API_KEY` on both hosts. The Next.js adapter sends it using the `X-API-Key` header; this service checks it with `secrets.compare_digest` before inference. `GET /health` stays available without a key. Local `npm run dev:ml` uses the project virtual environment and loads the Next.js development environment files via `@next/env`. If you run Uvicorn directly from `ml-service/`, add `--env-file ../.env.local` to load that file.

Images are limited to 5 MB and 32 megapixels, EXIF-transposed upright, and scaled to a maximum dimension of 1600px. CPU work runs in a worker thread. A semaphore serializes access to the shared MediaPipe models while allowing health requests to remain responsive. The included `Dockerfile` runs as a non-root user with a container `HEALTHCHECK`.

See [the setup guide](../docs/SETUP.md) for Python installation, Docker deployment, and the web application's Supabase setup.

## Tests

From the project root:

```powershell
venv\Scripts\python.exe -m pip install -r ml-service/requirements-dev.txt
venv\Scripts\python.exe -m unittest discover -s ml-service/tests
```

## Requirements

Dependencies are listed in `requirements.txt`:

- fastapi
- uvicorn
- mediapipe
- opencv-python-headless
- numpy
- pillow
- python-multipart
- python-dotenv (used by `uvicorn --env-file`)

## Acknowledgements

- **IDM-VTON** — [Improving Diffusion Models for Authentic Virtual Try-On in the Wild](https://arxiv.org/abs/2403.05139)  
  Choi et al., 2024. HuggingFace Space: [yisol/IDM-VTON](https://huggingface.co/spaces/yisol/IDM-VTON)

- **MediaPipe** — Google's ML framework for face mesh and selfie segmentation  
  [mediapipe.dev](https://mediapipe.dev)
