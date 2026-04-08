import io
import base64
import numpy as np
import cv2
from mediapipe.python.solutions.face_mesh import FaceMesh
from mediapipe.python.solutions import face_mesh as mp_face_mesh
import mediapipe as mp
from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

app = FastAPI(title="GlamFit ML Service", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["POST"],
    allow_headers=["*"],
)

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

UPPER_LIP = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291,
             308, 415, 310, 311, 312, 13, 82, 81, 80, 191, 78]
LOWER_LIP = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375,
             291, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 78]

# Left cheek blush region (from face's perspective — appears on right side of image)
LEFT_CHEEK = [
    50, 101, 118, 117, 116, 123, 147, 213, 192, 214,
    212, 216, 206, 203, 36, 47, 50
]
# Right cheek blush region
RIGHT_CHEEK = [
    280, 330, 347, 346, 345, 352, 376, 433, 416, 434,
    432, 436, 426, 423, 266, 277, 280
]

# Left eye — upper lid (for eyeshadow)
LEFT_EYE_UPPER = [
    362, 398, 384, 385, 386, 387, 388, 466,
    263, 249, 390, 373, 374, 380, 381, 382
]
# Right eye — upper lid
RIGHT_EYE_UPPER = [
    33, 246, 161, 160, 159, 158, 157, 173,
    133, 155, 154, 153, 145, 144, 163, 7
]

# Upper eyelid SKIN only — lid + crease region (NOT the eyeball)
# Left eye lid skin (MediaPipe left = your right in mirror)
LEFT_LID = [
    # Upper lid crease arc
    263, 466, 388, 387, 386, 385, 384, 398,
    # Back down along lid fold
    362, 382, 381, 380, 374, 373, 390, 249
]
LEFT_LID_UPPER_BOUND = [
    # Brow bone area just below brow
    336, 296, 334, 293, 300, 276, 283, 282, 295, 285
]

# Right eye lid skin
RIGHT_LID = [
    33, 246, 161, 160, 159, 158, 157, 173,
    133, 155, 154, 153, 145, 144, 163, 7
]
RIGHT_LID_UPPER_BOUND = [
    107, 66, 105, 63, 70, 46, 53, 52, 65, 55
]

# Eyeball exclusion zones — iris + sclera (white of eye)
# These are the inner eye opening landmarks
LEFT_EYEBALL = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]
RIGHT_EYEBALL = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]

# Left eyebrow (for gradient upper bound)
LEFT_BROW = [276, 283, 282, 295, 285, 300, 293, 334, 296, 336]
# Right eyebrow
RIGHT_BROW = [46, 53, 52, 65, 55, 70, 63, 105, 66, 107]

# Face oval for foundation
# Extended face oval that actually covers forehead
FACE_OVAL_FULL = [
    # Standard oval
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323,
    361, 288, 397, 365, 379, 378, 400, 377, 152, 148,
    176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
    162, 21, 54, 103, 67, 109, 10
]

# Exclusion zones for foundation
MOUTH_REGION = [
    0, 267, 269, 270, 409, 291, 375, 321, 405, 314,
    17, 84, 181, 91, 146, 61, 185, 40, 39, 37
]
LEFT_EYE_REGION  = [
    362, 382, 381, 380, 374, 373, 390, 249, 263,
    466, 388, 387, 386, 385, 384, 398
]
RIGHT_EYE_REGION = [
    33, 7, 163, 144, 145, 153, 154, 155, 133,
    173, 157, 158, 159, 160, 161, 246
]

# ── Helpers ──────────────────────────────────────────────────────────────────

def hex_to_bgr(hex_color: str) -> tuple:
    hex_color = hex_color.lstrip("#")
    if len(hex_color) != 6:
        raise ValueError(f"Invalid hex color: {hex_color}")
    r = int(hex_color[0:2], 16)
    g = int(hex_color[2:4], 16)
    b = int(hex_color[4:6], 16)
    return (b, g, r)

def decode_image(file_bytes: bytes) -> np.ndarray:
    nparr = np.frombuffer(file_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image.")
    return img

def encode_image_to_base64(img: np.ndarray) -> str:
    success, buffer = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 92])
    if not success:
        raise RuntimeError("Failed to encode result image.")
    return f"data:image/jpeg;base64,{base64.b64encode(buffer).decode()}"

def get_points(landmarks, indices: list, w: int, h: int) -> np.ndarray:
    pts = []
    for idx in indices:
        lm = landmarks.landmark[idx]
        x = max(0, min(w - 1, int(lm.x * w)))
        y = max(0, min(h - 1, int(lm.y * h)))
        pts.append([x, y])
    return np.array(pts, dtype=np.int32)

def blur_radius(h: int, w: int, factor: float = 0.015) -> int:
    r = int(min(h, w) * factor)
    return r if r % 2 == 1 else r + 1

# ── Makeup functions ─────────────────────────────────────────────────────────

def apply_lipstick(img, landmarks, color_bgr, intensity=0.7):
    h, w = img.shape[:2]

    # ── 1. Build soft mask ────────────────────────────────────────────────
    mask = np.zeros((h, w), dtype=np.float32)
    upper_pts = get_points(landmarks, UPPER_LIP, w, h)
    lower_pts = get_points(landmarks, LOWER_LIP, w, h)
    cv2.fillPoly(mask, [upper_pts], 1.0)
    cv2.fillPoly(mask, [lower_pts], 1.0)

    # Multi-pass blur for truly soft edges (not a single hard blur)
    br = blur_radius(h, w, 0.006)
    for _ in range(3):
        mask = cv2.GaussianBlur(mask, (br, br), 0)

    # ── 2. Exclude teeth ──────────────────────────────────────────────────
    # Teeth are bright (high L in Lab). Reduce alpha where pixels are very bright.
    img_lab = cv2.cvtColor(img, cv2.COLOR_BGR2Lab).astype(np.float32)
    L = img_lab[:, :, 0]  # 0-255 range in OpenCV
    # Pixels brighter than ~180/255 are likely teeth — suppress them
    teeth_suppress = np.clip((255 - L) / 80.0, 0, 1)
    mask = mask * teeth_suppress

    # ── 3. Lab-space color replacement ───────────────────────────────────
    # Convert lip color to Lab
    color_pixel = np.uint8([[list(color_bgr)]])
    color_lab = cv2.cvtColor(color_pixel, cv2.COLOR_BGR2Lab)[0][0].astype(np.float32)

    # Build target Lab image: keep original L, replace A and B with lip color
    target_lab = img_lab.copy()
    target_lab[:, :, 1] = color_lab[1]  # replace A (red-green)
    target_lab[:, :, 2] = color_lab[2]  # replace B (blue-yellow)

    # ── 4. Blend in Lab space ─────────────────────────────────────────────
    alpha_3 = np.stack([mask * intensity] * 3, axis=2)
    blended_lab = img_lab * (1 - alpha_3) + target_lab * alpha_3
    blended_lab = np.clip(blended_lab, 0, 255).astype(np.uint8)

    # ── 5. Convert back to BGR ────────────────────────────────────────────
    result = cv2.cvtColor(blended_lab, cv2.COLOR_Lab2BGR)

    # ── 6. Preserve original texture (micro-detail) ───────────────────────
    # High-frequency detail from original = original - gaussian_blur(original)
    orig_blur = cv2.GaussianBlur(img.astype(np.float32),
                                  (blur_radius(h, w, 0.01),) * 2, 0)
    texture = img.astype(np.float32) - orig_blur  # high-freq detail

    # Add texture back, weighted by mask (more texture where more makeup)
    mask_3 = np.stack([mask * intensity * 0.6] * 3, axis=2)
    result_f = result.astype(np.float32) + texture * mask_3
    result_f = np.clip(result_f, 0, 255).astype(np.uint8)

    return result_f


def apply_blush(img, landmarks, color_bgr, intensity=0.45):
    h, w = img.shape[:2]
    result_lab = cv2.cvtColor(img, cv2.COLOR_BGR2Lab).astype(np.float32)

    color_pixel = np.uint8([[list(color_bgr)]])
    color_lab = cv2.cvtColor(color_pixel, cv2.COLOR_BGR2Lab)[0][0].astype(np.float32)

    for cheek_indices in [LEFT_CHEEK, RIGHT_CHEEK]:
        pts = get_points(landmarks, cheek_indices, w, h)
        mask = np.zeros((h, w), dtype=np.float32)
        cv2.fillPoly(mask, [pts], 1.0)

        # Very heavy blur — blush is extremely diffused
        br = blur_radius(h, w, 0.07)
        for _ in range(4):
            mask = cv2.GaussianBlur(mask, (br, br), 0)

        # Blush: blend A/B channels only, keep L
        # Use softer intensity for A/B to avoid garish color
        target_lab = result_lab.copy()
        target_lab[:, :, 1] = (result_lab[:, :, 1] * 0.4 +
                                color_lab[1] * 0.6)
        target_lab[:, :, 2] = (result_lab[:, :, 2] * 0.4 +
                                color_lab[2] * 0.6)

        alpha_3 = np.stack([mask * intensity] * 3, axis=2)
        result_lab = result_lab * (1 - alpha_3) + target_lab * alpha_3

    result_lab = np.clip(result_lab, 0, 255).astype(np.uint8)
    return cv2.cvtColor(result_lab, cv2.COLOR_Lab2BGR)


def apply_eyeshadow(img, landmarks, color_bgr, intensity=0.65):
    h, w = img.shape[:2]
    result = img.copy().astype(np.float32)

    color_pixel = np.uint8([[list(color_bgr)]])
    color_lab = cv2.cvtColor(color_pixel, cv2.COLOR_BGR2Lab)[0][0].astype(np.float32)
    color_bgr_f = np.array(color_bgr, dtype=np.float32)

    for lid_indices, brow_indices, eyeball_indices in [
        (LEFT_LID, LEFT_LID_UPPER_BOUND, LEFT_EYEBALL),
        (RIGHT_LID, RIGHT_LID_UPPER_BOUND, RIGHT_EYEBALL),
    ]:
        lid_pts  = get_points(landmarks, lid_indices, w, h)
        brow_pts = get_points(landmarks, brow_indices, w, h)
        eye_pts  = get_points(landmarks, eyeball_indices, w, h)

        # ── Shadow region ──────────────────────────────────────────────
        all_pts = np.vstack([lid_pts, brow_pts])
        shadow_mask = np.zeros((h, w), dtype=np.float32)
        hull = cv2.convexHull(all_pts)
        cv2.fillConvexPoly(shadow_mask, hull, 1.0)

        # ── Exclude eyeball ────────────────────────────────────────────
        eyeball_mask = np.zeros((h, w), dtype=np.uint8)
        eye_hull = cv2.convexHull(eye_pts)
        cv2.fillConvexPoly(eyeball_mask, eye_hull, 255)
        kernel = np.ones((3, 3), np.uint8)
        eyeball_mask = cv2.dilate(eyeball_mask, kernel, iterations=3)
        shadow_mask[eyeball_mask > 0] = 0.0

        # ── Gradient: full at lash line, zero at brow ──────────────────
        lash_y = int(lid_pts[:, 1].max())
        brow_y = int(brow_pts[:, 1].min())
        x1 = max(0, all_pts[:, 0].min() - 4)
        x2 = min(w, all_pts[:, 0].max() + 4)

        if brow_y < lash_y:
            for y in range(max(0, brow_y - 2), min(h, lash_y + 2)):
                if y < brow_y or y > lash_y:
                    shadow_mask[y, x1:x2] = 0.0
                else:
                    t = (lash_y - y) / max(lash_y - brow_y, 1)
                    # Aggressive ease: very opaque near lash, quick fade
                    grad = (1.0 - t) ** 1.2
                    shadow_mask[y, x1:x2] *= grad

        # ── Multi-pass blur ────────────────────────────────────────────
        br = blur_radius(h, w, 0.007)
        for _ in range(3):
            shadow_mask = cv2.GaussianBlur(shadow_mask, (br, br), 0)

        # ── Two-layer blend: Lab color + multiply darkening ────────────

        # Layer 1: Direct color overlay (strong, no Lab preservation)
        # This gives the actual pigment color
        color_layer = np.full((h, w, 3), color_bgr_f)

        # Layer 2: Multiply blend — darkens like real eyeshadow pigment
        # multiply = (original * color) / 255
        multiply_layer = (result * color_layer) / 255.0

        # Mix between multiply and direct color based on color darkness
        # Dark shadows (smoky, plum) = more multiply
        # Bright shadows (gold, teal) = more direct color
        color_brightness = (color_bgr_f[0] + color_bgr_f[1] + color_bgr_f[2]) / (3 * 255)
        multiply_weight = 1.0 - color_brightness  # dark colors = more multiply
        direct_weight   = color_brightness         # bright colors = more direct

        blended_color = (multiply_layer * multiply_weight +
                         color_layer * direct_weight)

        # Layer 3: Also shift Lab A/B so hue is accurate
        result_lab = cv2.cvtColor(result.astype(np.uint8),
                                   cv2.COLOR_BGR2Lab).astype(np.float32)
        result_lab[:, :, 1] = result_lab[:, :, 1] * 0.2 + color_lab[1] * 0.8
        result_lab[:, :, 2] = result_lab[:, :, 2] * 0.2 + color_lab[2] * 0.8
        lab_color_result = cv2.cvtColor(
            np.clip(result_lab, 0, 255).astype(np.uint8),
            cv2.COLOR_Lab2BGR
        ).astype(np.float32)

        # Final = 60% multiply+direct, 40% Lab (for hue accuracy)
        final_color = blended_color * 0.6 + lab_color_result * 0.4

        # Apply with mask
        alpha_3 = np.stack([shadow_mask * intensity] * 3, axis=2)
        result = result * (1 - alpha_3) + final_color * alpha_3

    return np.clip(result, 0, 255).astype(np.uint8)


def apply_foundation(img, landmarks, color_bgr, intensity=0.3):
    h, w = img.shape[:2]

    # ── 1. Face segmentation mask ─────────────────────────────────────────
    img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    seg_result = segmentor.process(img_rgb)
    if seg_result.segmentation_mask is None:
        return img
    seg_mask = seg_result.segmentation_mask  # float32 0-1

    # ── 2. Face oval mask (extended to forehead) ──────────────────────────
    face_mask = np.zeros((h, w), dtype=np.float32)
    oval_pts = get_points(landmarks, FACE_OVAL_FULL, w, h)

    # Find forehead top — landmark 10 is top of forehead
    top_lm = landmarks.landmark[10]
    forehead_y = max(0, int(top_lm.y * h) - int(h * 0.06))  # extend upward 6%

    # Extend oval upward by lifting the top points
    for i, pt in enumerate(oval_pts):
        if pt[1] < oval_pts[:, 1].mean() - h * 0.05:
            oval_pts[i][1] = max(forehead_y, pt[1] - int(h * 0.04))

    cv2.fillPoly(face_mask, [oval_pts], 1.0)

    # ── 3. Combine seg + oval ─────────────────────────────────────────────
    combined = seg_mask * face_mask

    # ── 4. Exclude eyes, mouth, teeth ────────────────────────────────────
    for excl_indices in [LEFT_EYE_REGION, RIGHT_EYE_REGION, MOUTH_REGION]:
        excl_pts = get_points(landmarks, excl_indices, w, h)
        excl_mask = np.zeros((h, w), dtype=np.uint8)
        cv2.fillConvexPoly(excl_mask, cv2.convexHull(excl_pts), 255)
        # Slightly expand exclusion zone
        kernel = np.ones((5, 5), np.uint8)
        excl_mask = cv2.dilate(excl_mask, kernel, iterations=3)
        combined[excl_mask > 0] = 0.0

    # Also suppress bright pixels (teeth/whites of eyes)
    img_lab = cv2.cvtColor(img, cv2.COLOR_BGR2Lab).astype(np.float32)
    L = img_lab[:, :, 0]
    bright_suppress = np.clip((220 - L) / 60.0, 0, 1)
    combined = combined * bright_suppress

    # ── 5. Smooth mask edges ──────────────────────────────────────────────
    br = blur_radius(h, w, 0.018)
    combined = cv2.GaussianBlur(combined, (br, br), 0)

    # ── 6. Lab blend ──────────────────────────────────────────────────────
    color_pixel = np.uint8([[list(color_bgr)]])
    color_lab = cv2.cvtColor(color_pixel, cv2.COLOR_BGR2Lab)[0][0].astype(np.float32)

    target_lab = img_lab.copy()
    # Foundation: barely touch L, shift A/B toward skin tone
    target_lab[:, :, 0] = img_lab[:, :, 0] * 0.88 + color_lab[0] * 0.12
    target_lab[:, :, 1] = img_lab[:, :, 1] * 0.45 + color_lab[1] * 0.55
    target_lab[:, :, 2] = img_lab[:, :, 2] * 0.45 + color_lab[2] * 0.55

    alpha_3 = np.stack([combined * intensity] * 3, axis=2)
    blended = img_lab * (1 - alpha_3) + target_lab * alpha_3
    blended = np.clip(blended, 0, 255).astype(np.uint8)
    return cv2.cvtColor(blended, cv2.COLOR_Lab2BGR)


# ── Routes ───────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "GlamFit ML", "version": "2.0.0"}


@app.post("/process/makeup")
async def process_makeup(
    image: UploadFile = File(...),
    makeup_type: str = Form(...),
    color: str = Form(...),
    intensity: float = Form(0.7),
):
    if makeup_type not in ("lipstick", "blush", "eyeshadow", "foundation"):
        raise HTTPException(400, f"Invalid makeup_type: {makeup_type}")
    if not (0.0 <= intensity <= 1.0):
        raise HTTPException(400, "intensity must be 0.0–1.0")

    raw_bytes = await image.read()
    if len(raw_bytes) > 5 * 1024 * 1024:
        raise HTTPException(413, "Image too large. Max 5MB.")

    try:
        img_bgr = decode_image(raw_bytes)
    except ValueError as e:
        raise HTTPException(400, str(e))

    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    results = face_mesh.process(img_rgb)

    if not results.multi_face_landmarks:
        raise HTTPException(422, "No face detected. Use a clear frontal face photo.")

    face_landmarks = results.multi_face_landmarks[0]

    try:
        color_bgr = hex_to_bgr(color)
    except ValueError as e:
        raise HTTPException(400, str(e))

    try:
        if makeup_type == "lipstick":
            result_img = apply_lipstick(img_bgr, face_landmarks, color_bgr, intensity)
        elif makeup_type == "blush":
            result_img = apply_blush(img_bgr, face_landmarks, color_bgr, intensity)
        elif makeup_type == "eyeshadow":
            result_img = apply_eyeshadow(img_bgr, face_landmarks, color_bgr, intensity)
        elif makeup_type == "foundation":
            result_img = apply_foundation(img_bgr, face_landmarks, color_bgr, intensity)
    except Exception as e:
        raise HTTPException(500, f"Makeup application failed: {str(e)}")

    return {
        "success": True,
        "makeup_type": makeup_type,
        "result_image": encode_image_to_base64(result_img),
    }