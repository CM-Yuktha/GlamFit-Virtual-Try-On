import asyncio
import base64
import io
import json
import logging
import os
import secrets

import cv2
import mediapipe as mp
import numpy as np
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from mediapipe.python.solutions.face_mesh import FaceMesh
from PIL import Image, ImageOps
from starlette.concurrency import run_in_threadpool

logger = logging.getLogger("glamfit.ml")

app = FastAPI(title="GlamFit ML Service", version="2.1.0")

# Requests arrive through authenticated Next.js routes. Set this shared secret
# on both services when deploying the image service outside localhost.
SERVICE_API_KEY = os.getenv("ML_SERVICE_API_KEY", "")
# MediaPipe model instances are shared and must not process concurrently.
inference_lock = asyncio.Semaphore(1)

VALID_MAKEUP_TYPES = ("lipstick", "blush", "eyeshadow", "foundation")
LAYER_ORDER = {
    "foundation": 0,
    "blush": 1,
    "eyeshadow": 2,
    "lipstick": 3,
}
MAX_IMAGE_PIXELS = 32_000_000

# ── Initialize models ────────────────────────────────────────────────────────

face_mesh = FaceMesh(
    static_image_mode=True,
    max_num_faces=1,
    refine_landmarks=True,
    min_detection_confidence=0.5,
)

# Face segmentation for foundation
mp_selfie = mp.solutions.selfie_segmentation
segmentor = mp_selfie.SelfieSegmentation(model_selection=1)

# ── Landmark indices ─────────────────────────────────────────────────────────

UPPER_LIP = [
    61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291,
    308, 415, 310, 311, 312, 13, 82, 81, 80, 191, 78,
]
LOWER_LIP = [
    61, 146, 91, 181, 84, 17, 314, 405, 321, 375,
    291, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 78,
]
# Inner lip opening used to exclude teeth/mouth cavity without washing out lip highlights
INNER_MOUTH = [
    78, 191, 80, 81, 82, 13, 312, 311, 310, 415,
    308, 324, 318, 402, 317, 14, 87, 178, 88, 95,
]

# Left cheek blush region (from face's perspective — appears on right side of image)
LEFT_CHEEK = [
    50, 101, 118, 117, 116, 123, 147, 213, 192, 214,
    212, 216, 206, 203, 36, 47, 50,
]
# Right cheek blush region
RIGHT_CHEEK = [
    280, 330, 347, 346, 345, 352, 376, 433, 416, 434,
    432, 436, 426, 423, 266, 277, 280,
]

# Brow bone upper boundaries for eyeshadow
LEFT_LID_UPPER_BOUND = [336, 296, 334, 293, 300, 276, 283, 282, 295, 285]
RIGHT_LID_UPPER_BOUND = [107, 66, 105, 63, 70, 46, 53, 52, 65, 55]

# Inner eye opening contours (used as eyeball exclusion and lash-line anchor)
LEFT_EYE = [
    263, 249, 390, 373, 374, 380, 381, 382,
    362, 398, 384, 385, 386, 387, 388, 466,
]
RIGHT_EYE = [
    33, 7, 163, 144, 145, 153, 154, 155,
    133, 173, 157, 158, 159, 160, 161, 246,
]

# Extended face oval for foundation
FACE_OVAL_FULL = [
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323,
    361, 288, 397, 365, 379, 378, 400, 377, 152, 148,
    176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
    162, 21, 54, 103, 67, 109, 10,
]

# Mouth exclusion zone for foundation
MOUTH_REGION = [
    0, 267, 269, 270, 409, 291, 375, 321, 405, 314,
    17, 84, 181, 91, 146, 61, 185, 40, 39, 37,
]

# ── Helpers ──────────────────────────────────────────────────────────────────


def hex_to_bgr(hex_color: str) -> tuple[int, int, int]:
    cleaned = hex_color.lstrip("#")
    if len(cleaned) != 6:
        raise ValueError(f"Invalid hex color: {hex_color}")
    r = int(cleaned[0:2], 16)
    g = int(cleaned[2:4], 16)
    b = int(cleaned[4:6], 16)
    return (b, g, r)


def decode_image(file_bytes: bytes) -> np.ndarray:
    try:
        with Image.open(io.BytesIO(file_bytes)) as source:
            if source.width <= 0 or source.height <= 0:
                raise ValueError("Invalid image dimensions.")
            if source.width * source.height > MAX_IMAGE_PIXELS:
                raise ValueError("Image exceeds the 32-megapixel limit.")
            # Apply EXIF orientation so portrait mobile photos stay upright.
            oriented = ImageOps.exif_transpose(source)
            rgb = oriented.convert("RGB")
            img_rgb = np.asarray(rgb, dtype=np.uint8)
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("Invalid image or image exceeds the 32-megapixel limit.") from exc

    img = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
    h, w = img.shape[:2]
    if max(h, w) > 1600:
        scale = 1600 / max(h, w)
        img = cv2.resize(img, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA)
    return img


def encode_image_to_base64(img: np.ndarray) -> str:
    success, buffer = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 92])
    if not success:
        raise RuntimeError("Failed to encode result image.")
    return f"data:image/jpeg;base64,{base64.b64encode(buffer).decode()}"


def get_points(landmarks, indices: list[int], w: int, h: int) -> np.ndarray:
    pts = []
    for idx in indices:
        lm = landmarks.landmark[idx]
        x = max(0, min(w - 1, int(lm.x * w)))
        y = max(0, min(h - 1, int(lm.y * h)))
        pts.append([x, y])
    return np.array(pts, dtype=np.int32)


def blur_radius(h: int, w: int, factor: float = 0.015) -> int:
    r = max(1, int(min(h, w) * factor))
    return r if r % 2 == 1 else r + 1


def parse_layers_payload(
    makeup_type: str | None,
    color: str | None,
    intensity: float,
    layers_json: str | None,
) -> list[dict]:
    if layers_json is not None and layers_json.strip() != "":
        try:
            raw_layers = json.loads(layers_json)
        except json.JSONDecodeError as exc:
            raise HTTPException(400, "Invalid layers JSON payload.") from exc
        if not isinstance(raw_layers, list) or not (1 <= len(raw_layers) <= len(VALID_MAKEUP_TYPES)):
            raise HTTPException(400, "layers must contain between 1 and 4 makeup effects.")
        parsed = []
        seen: set[str] = set()
        for entry in raw_layers:
            if not isinstance(entry, dict):
                raise HTTPException(400, "Each layer must be an object.")
            m_type = entry.get("makeup_type")
            m_color = entry.get("color")
            m_intensity = entry.get("intensity", 0.7)
            if m_type not in VALID_MAKEUP_TYPES:
                raise HTTPException(400, f"Invalid makeup_type: {m_type}")
            if m_type in seen:
                raise HTTPException(400, f"Duplicate makeup_type in layers: {m_type}")
            try:
                intensity_val = float(m_intensity)
            except (TypeError, ValueError) as exc:
                raise HTTPException(400, "intensity must be 0.0–1.0") from exc
            if not np.isfinite(intensity_val) or not (0.0 <= intensity_val <= 1.0):
                raise HTTPException(400, "intensity must be 0.0–1.0")
            if not isinstance(m_color, str):
                raise HTTPException(400, "Invalid hex color.")
            try:
                bgr = hex_to_bgr(m_color)
            except ValueError as exc:
                raise HTTPException(400, str(exc)) from exc
            seen.add(m_type)
            parsed.append({"makeup_type": m_type, "color_bgr": bgr, "intensity": intensity_val})
        parsed.sort(key=lambda item: LAYER_ORDER[item["makeup_type"]])
        return parsed

    if makeup_type not in VALID_MAKEUP_TYPES:
        raise HTTPException(400, f"Invalid makeup_type: {makeup_type}")
    if not np.isfinite(intensity) or not (0.0 <= intensity <= 1.0):
        raise HTTPException(400, "intensity must be 0.0–1.0")
    if not color:
        raise HTTPException(400, "color is required.")
    try:
        bgr = hex_to_bgr(color)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    return [{"makeup_type": makeup_type, "color_bgr": bgr, "intensity": float(intensity)}]


# ── Makeup functions ─────────────────────────────────────────────────────────


def apply_lipstick(img: np.ndarray, landmarks, color_bgr: tuple[int, int, int], intensity: float = 0.7) -> np.ndarray:
    h, w = img.shape[:2]

    # 1. Build lip mask and subtract the inner mouth cavity (teeth/tongue)
    mask = np.zeros((h, w), dtype=np.float32)
    upper_pts = get_points(landmarks, UPPER_LIP, w, h)
    lower_pts = get_points(landmarks, LOWER_LIP, w, h)
    cv2.fillPoly(mask, [upper_pts], 1.0)
    cv2.fillPoly(mask, [lower_pts], 1.0)

    inner_pts = get_points(landmarks, INNER_MOUTH, w, h)
    inner_mask = np.zeros((h, w), dtype=np.uint8)
    cv2.fillPoly(inner_mask, [inner_pts], 255)
    mask[inner_mask > 0] = 0.0

    # Multi-pass blur for soft edges while keeping the inner mouth cavity clean
    br = blur_radius(h, w, 0.006)
    for _ in range(3):
        mask = cv2.GaussianBlur(mask, (br, br), 0)
    mask[inner_mask > 0] *= 0.15

    # 2. Lab-space color replacement (preserves original luminance & natural lip highlights)
    img_lab = cv2.cvtColor(img, cv2.COLOR_BGR2Lab).astype(np.float32)
    color_pixel = np.uint8([[list(color_bgr)]])
    color_lab = cv2.cvtColor(color_pixel, cv2.COLOR_BGR2Lab)[0][0].astype(np.float32)

    target_lab = img_lab.copy()
    target_lab[:, :, 1] = color_lab[1]
    target_lab[:, :, 2] = color_lab[2]

    alpha_3 = (mask * intensity)[:, :, None]
    blended_lab = img_lab * (1.0 - alpha_3) + target_lab * alpha_3
    blended_lab = np.clip(blended_lab, 0, 255).astype(np.uint8)
    result = cv2.cvtColor(blended_lab, cv2.COLOR_Lab2BGR)

    # 3. Preserve original micro-texture
    tex_br = blur_radius(h, w, 0.01)
    orig_blur = cv2.GaussianBlur(img.astype(np.float32), (tex_br, tex_br), 0)
    texture = img.astype(np.float32) - orig_blur

    result_f = result.astype(np.float32) + texture * (mask * intensity * 0.6)[:, :, None]
    return np.clip(result_f, 0, 255).astype(np.uint8)


def apply_blush(img: np.ndarray, landmarks, color_bgr: tuple[int, int, int], intensity: float = 0.45) -> np.ndarray:
    h, w = img.shape[:2]
    result_lab = cv2.cvtColor(img, cv2.COLOR_BGR2Lab).astype(np.float32)

    color_pixel = np.uint8([[list(color_bgr)]])
    color_lab = cv2.cvtColor(color_pixel, cv2.COLOR_BGR2Lab)[0][0].astype(np.float32)

    for cheek_indices in (LEFT_CHEEK, RIGHT_CHEEK):
        pts = get_points(landmarks, cheek_indices, w, h)
        mask = np.zeros((h, w), dtype=np.float32)
        cv2.fillPoly(mask, [pts], 1.0)

        # Heavy diffusion for natural cheek blush
        br = blur_radius(h, w, 0.07)
        for _ in range(4):
            mask = cv2.GaussianBlur(mask, (br, br), 0)

        target_lab = result_lab.copy()
        target_lab[:, :, 1] = result_lab[:, :, 1] * 0.4 + color_lab[1] * 0.6
        target_lab[:, :, 2] = result_lab[:, :, 2] * 0.4 + color_lab[2] * 0.6

        alpha_3 = (mask * intensity)[:, :, None]
        result_lab = result_lab * (1.0 - alpha_3) + target_lab * alpha_3

    result_lab = np.clip(result_lab, 0, 255).astype(np.uint8)
    return cv2.cvtColor(result_lab, cv2.COLOR_Lab2BGR)


def apply_eyeshadow(img: np.ndarray, landmarks, color_bgr: tuple[int, int, int], intensity: float = 0.65) -> np.ndarray:
    h, w = img.shape[:2]
    result = img.copy().astype(np.float32)

    color_pixel = np.uint8([[list(color_bgr)]])
    color_lab = cv2.cvtColor(color_pixel, cv2.COLOR_BGR2Lab)[0][0].astype(np.float32)
    color_bgr_f = np.array(color_bgr, dtype=np.float32)
    color_layer = np.full((h, w, 3), color_bgr_f, dtype=np.float32)
    color_brightness = float(color_bgr_f.mean() / 255.0)
    multiply_weight = 1.0 - color_brightness
    direct_weight = color_brightness

    ys = np.arange(h, dtype=np.float32)[:, None]

    for eye_indices, brow_indices in (
        (LEFT_EYE, LEFT_LID_UPPER_BOUND),
        (RIGHT_EYE, RIGHT_LID_UPPER_BOUND),
    ):
        eye_pts = get_points(landmarks, eye_indices, w, h)
        brow_pts = get_points(landmarks, brow_indices, w, h)

        # Shadow region spans from eye contour up toward brow bone
        all_pts = np.vstack([eye_pts, brow_pts])
        shadow_mask = np.zeros((h, w), dtype=np.float32)
        cv2.fillConvexPoly(shadow_mask, cv2.convexHull(all_pts), 1.0)

        # Exclude the eyeball (sclera + iris)
        eyeball_mask = np.zeros((h, w), dtype=np.uint8)
        cv2.fillConvexPoly(eyeball_mask, cv2.convexHull(eye_pts), 255)
        eyeball_mask = cv2.dilate(eyeball_mask, np.ones((3, 3), np.uint8), iterations=3)
        shadow_mask[eyeball_mask > 0] = 0.0

        # Vectorized vertical gradient: strongest near lash line, fading to zero at brow
        lash_y = int(eye_pts[:, 1].max())
        brow_y = int(brow_pts[:, 1].min())
        x1 = max(0, int(all_pts[:, 0].min()) - 4)
        x2 = min(w, int(all_pts[:, 0].max()) + 4)

        if brow_y < lash_y and x1 < x2:
            span = max(lash_y - brow_y, 1)
            t = np.clip((lash_y - ys) / span, 0.0, 1.0)
            grad = np.where((ys >= brow_y) & (ys <= lash_y), (1.0 - t) ** 1.2, 0.0)
            shadow_mask[:, x1:x2] *= grad

        br = blur_radius(h, w, 0.007)
        for _ in range(3):
            shadow_mask = cv2.GaussianBlur(shadow_mask, (br, br), 0)

        multiply_layer = (result * color_layer) / 255.0
        blended_color = multiply_layer * multiply_weight + color_layer * direct_weight

        result_lab = cv2.cvtColor(np.clip(result, 0, 255).astype(np.uint8), cv2.COLOR_BGR2Lab).astype(np.float32)
        result_lab[:, :, 1] = result_lab[:, :, 1] * 0.2 + color_lab[1] * 0.8
        result_lab[:, :, 2] = result_lab[:, :, 2] * 0.2 + color_lab[2] * 0.8
        lab_color_result = cv2.cvtColor(
            np.clip(result_lab, 0, 255).astype(np.uint8),
            cv2.COLOR_Lab2BGR,
        ).astype(np.float32)

        final_color = blended_color * 0.6 + lab_color_result * 0.4
        alpha_3 = (shadow_mask * intensity)[:, :, None]
        result = result * (1.0 - alpha_3) + final_color * alpha_3

    return np.clip(result, 0, 255).astype(np.uint8)


def apply_foundation(img: np.ndarray, landmarks, color_bgr: tuple[int, int, int], intensity: float = 0.3) -> np.ndarray:
    h, w = img.shape[:2]

    # 1. Foreground person segmentation mask
    img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    seg_result = segmentor.process(img_rgb)
    if seg_result.segmentation_mask is None:
        return img
    seg_mask = seg_result.segmentation_mask

    # 2. Face oval mask extended gently onto forehead
    face_mask = np.zeros((h, w), dtype=np.float32)
    oval_pts = get_points(landmarks, FACE_OVAL_FULL, w, h)
    top_lm = landmarks.landmark[10]
    forehead_y = max(0, int(top_lm.y * h) - int(h * 0.06))
    mean_y = float(oval_pts[:, 1].mean())
    for i in range(len(oval_pts)):
        if oval_pts[i][1] < mean_y - h * 0.05:
            oval_pts[i][1] = max(forehead_y, oval_pts[i][1] - int(h * 0.04))

    cv2.fillPoly(face_mask, [oval_pts], 1.0)
    combined = seg_mask * face_mask

    # 3. Exclude eyes and mouth
    kernel = np.ones((5, 5), np.uint8)
    for excl_indices in (LEFT_EYE, RIGHT_EYE, MOUTH_REGION):
        excl_pts = get_points(landmarks, excl_indices, w, h)
        excl_mask = np.zeros((h, w), dtype=np.uint8)
        cv2.fillConvexPoly(excl_mask, cv2.convexHull(excl_pts), 255)
        excl_mask = cv2.dilate(excl_mask, kernel, iterations=3)
        combined[excl_mask > 0] = 0.0

    # Suppress specular glare / whites of eyes
    img_lab = cv2.cvtColor(img, cv2.COLOR_BGR2Lab).astype(np.float32)
    bright_suppress = np.clip((235.0 - img_lab[:, :, 0]) / 45.0, 0.0, 1.0)
    combined = combined * bright_suppress

    br = blur_radius(h, w, 0.018)
    combined = cv2.GaussianBlur(combined, (br, br), 0)

    color_pixel = np.uint8([[list(color_bgr)]])
    color_lab = cv2.cvtColor(color_pixel, cv2.COLOR_BGR2Lab)[0][0].astype(np.float32)

    target_lab = img_lab.copy()
    target_lab[:, :, 0] = img_lab[:, :, 0] * 0.88 + color_lab[0] * 0.12
    target_lab[:, :, 1] = img_lab[:, :, 1] * 0.45 + color_lab[1] * 0.55
    target_lab[:, :, 2] = img_lab[:, :, 2] * 0.45 + color_lab[2] * 0.55

    alpha_3 = (combined * intensity)[:, :, None]
    blended = img_lab * (1.0 - alpha_3) + target_lab * alpha_3
    blended = np.clip(blended, 0, 255).astype(np.uint8)
    return cv2.cvtColor(blended, cv2.COLOR_Lab2BGR)


EFFECT_HANDLERS = {
    "lipstick": apply_lipstick,
    "blush": apply_blush,
    "eyeshadow": apply_eyeshadow,
    "foundation": apply_foundation,
}


# ── Routes ───────────────────────────────────────────────────────────────────


@app.get("/health")
def health():
    return {"status": "ok", "service": "GlamFit ML", "version": "2.1.0"}


@app.post("/process/makeup")
async def process_makeup(
    image: UploadFile = File(...),
    makeup_type: str | None = Form(None),
    color: str | None = Form(None),
    intensity: float = Form(0.7),
    layers: str | None = Form(None),
    x_api_key: str | None = Header(None),
):
    if SERVICE_API_KEY and not secrets.compare_digest(x_api_key or "", SERVICE_API_KEY):
        raise HTTPException(401, "Invalid service credentials.")

    parsed_layers = parse_layers_payload(makeup_type, color, intensity, layers)

    if image.content_type not in ("image/jpeg", "image/png", "image/webp"):
        raise HTTPException(400, "Use a JPG, PNG, or WebP image.")
    raw_bytes = await image.read(5 * 1024 * 1024 + 1)
    if len(raw_bytes) > 5 * 1024 * 1024:
        raise HTTPException(413, "Image too large. Max 5MB.")

    async with inference_lock:
        return await run_in_threadpool(process_makeup_image, raw_bytes, parsed_layers)


def process_makeup_image(raw_bytes: bytes, parsed_layers: list[dict]):
    try:
        img_bgr = decode_image(raw_bytes)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e

    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    results = face_mesh.process(img_rgb)

    if not results.multi_face_landmarks:
        raise HTTPException(422, "No face detected. Use a clear frontal face photo.")

    face_landmarks = results.multi_face_landmarks[0]

    try:
        result_img = img_bgr
        for layer in parsed_layers:
            handler = EFFECT_HANDLERS[layer["makeup_type"]]
            result_img = handler(result_img, face_landmarks, layer["color_bgr"], layer["intensity"])
    except Exception as exc:
        logger.exception("Makeup application failed")
        raise HTTPException(500, "Makeup application failed.") from exc

    return {
        "success": True,
        "makeup_type": parsed_layers[0]["makeup_type"],
        "applied_layers": [layer["makeup_type"] for layer in parsed_layers],
        "result_image": encode_image_to_base64(result_img),
    }
