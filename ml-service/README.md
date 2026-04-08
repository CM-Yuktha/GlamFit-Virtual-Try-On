# GlamFit ML Service

FastAPI service powering GlamFit makeup try-on.

This service receives a face image plus makeup parameters and returns a processed image as a base64 data URL.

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
	"version": "2.0.0"
}
```

### `POST /process/makeup`

Processes one face image with the selected makeup style.

Form fields:

- `image`: image file (`jpeg`, `png`, `webp`)
- `makeup_type`: `lipstick` | `blush` | `eyeshadow` | `foundation`
- `color`: hex color string (example `#e91e8c`)
- `intensity`: float from `0.0` to `1.0` (default `0.7`)

Validation behavior:

- Invalid makeup type -> `400`
- Invalid intensity -> `400`
- Image too large (>5 MB) -> `413`
- No detectable face -> `422`

Example success response:

```json
{
	"success": true,
	"makeup_type": "lipstick",
	"result_image": "data:image/jpeg;base64,..."
}
```

## Makeup Effects

- Lipstick: soft lip mask + Lab-space blending + detail preservation.
- Blush: bilateral cheek region tint with heavy diffusion.
- Eyeshadow: lid region blending with eyeball exclusion and gradient falloff.
- Foundation: segmented face region tinting with eye/mouth exclusion.

## Setup

### 1. Install dependencies

From project root:

```bash
py -m pip install -r ml-service/requirements.txt
```

Or inside this folder:

```bash
py -m pip install -r requirements.txt
```

### 2. Run the service

From project root:

```bash
py -m uvicorn app:app --reload --host 0.0.0.0 --port 8000 --app-dir ml-service
```

From `ml-service/`:

```bash
py -m uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

### 3. Verify

Open:

- http://localhost:8000/health

## CORS

Configured to allow:

- `http://localhost:3000`

If frontend runs on another origin, update CORS config in `app.py`.

## Requirements

Dependencies are listed in `requirements.txt`:

- fastapi
- uvicorn
- mediapipe
- opencv-python-headless
- numpy
- pillow
- python-multipart

## Troubleshooting

### Import errors / dependency issues

- Use Python 3.10 or 3.11.
- Create a clean virtual environment.
- Reinstall requirements.

### Face not detected

- Use a clear frontal image.
- Improve lighting and avoid occlusions.

### Slow response

- MediaPipe runs on CPU; large images may increase processing time.
- Keep uploads reasonably sized (< 5 MB).

### Frontend cannot connect

- Confirm service is running on port 8000.
- Confirm frontend points to the same URL via `ML_SERVICE_URL`.
