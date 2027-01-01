import base64
import io
import json
import math
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app as service


def make_synthetic_landmarks():
    """Build deterministic 478 MediaPipe-style face landmarks inside a 256x256 portrait."""
    points = [SimpleNamespace(x=0.5, y=0.5, z=0.0) for _ in range(478)]

    def place_ring(indices, cx, cy, rx, ry):
        total = len(indices)
        for i, idx in enumerate(indices):
            angle = (2.0 * math.pi * i) / max(total, 1)
            points[idx] = SimpleNamespace(
                x=cx + rx * math.cos(angle),
                y=cy + ry * math.sin(angle),
                z=0.0,
            )

    place_ring(service.FACE_OVAL_FULL, 0.5, 0.52, 0.30, 0.36)
    place_ring(service.LEFT_CHEEK, 0.65, 0.58, 0.08, 0.06)
    place_ring(service.RIGHT_CHEEK, 0.35, 0.58, 0.08, 0.06)
    place_ring(service.LEFT_EYE, 0.62, 0.42, 0.05, 0.025)
    place_ring(service.RIGHT_EYE, 0.38, 0.42, 0.05, 0.025)
    for i, idx in enumerate(service.LEFT_LID_UPPER_BOUND):
        points[idx] = SimpleNamespace(x=0.56 + 0.013 * i, y=0.35, z=0.0)
    for i, idx in enumerate(service.RIGHT_LID_UPPER_BOUND):
        points[idx] = SimpleNamespace(x=0.32 + 0.013 * i, y=0.35, z=0.0)
    place_ring(service.UPPER_LIP, 0.5, 0.70, 0.09, 0.025)
    place_ring(service.LOWER_LIP, 0.5, 0.73, 0.09, 0.025)
    place_ring(service.INNER_MOUTH, 0.5, 0.715, 0.05, 0.008)
    points[10] = SimpleNamespace(x=0.5, y=0.20, z=0.0)
    return SimpleNamespace(landmark=points)


def make_jpeg_bytes(size=(256, 256), color=(205, 168, 145), exif_orientation=None):
    buf = io.BytesIO()
    img = Image.new("RGB", size, color)
    save_kwargs = {"format": "JPEG", "quality": 95}
    if exif_orientation is not None:
        exif = img.getexif()
        exif[274] = exif_orientation  # EXIF Orientation tag
        save_kwargs["exif"] = exif
    img.save(buf, **save_kwargs)
    return buf.getvalue()


class MakeupApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(service.app)
        self.fields = {"makeup_type": "lipstick", "color": "#c0392b", "intensity": "0.75"}
        self.landmarks = make_synthetic_landmarks()
        self.face_result = SimpleNamespace(multi_face_landmarks=[self.landmarks])
        self.seg_result = SimpleNamespace(segmentation_mask=np.ones((256, 256), dtype=np.float32))

    def test_service_key_is_required_when_configured(self):
        with patch.object(service, "SERVICE_API_KEY", "test-service-key"):
            response = self.client.post(
                "/process/makeup",
                data=self.fields,
                files={"image": ("photo.jpg", b"image", "image/jpeg")},
            )
        self.assertEqual(response.status_code, 401)

    def test_bad_image_is_a_recoverable_validation_error(self):
        response = self.client.post(
            "/process/makeup",
            data=self.fields,
            files={"image": ("photo.jpg", b"not an image", "image/jpeg")},
        )
        self.assertEqual(response.status_code, 400)

    def test_no_face_returns_actionable_error(self):
        response = self.client.post(
            "/process/makeup",
            data=self.fields,
            files={"image": ("blank.jpg", make_jpeg_bytes((128, 128), (255, 255, 255)), "image/jpeg")},
        )
        self.assertEqual(response.status_code, 422)
        self.assertIn("No face detected", response.json()["detail"])

    def test_health_does_not_require_service_key(self):
        with patch.object(service, "SERVICE_API_KEY", "test-service-key"):
            self.assertEqual(self.client.get("/health").json()["status"], "ok")

    def test_all_four_effects_succeed_and_modify_image(self):
        portrait = make_jpeg_bytes((256, 256), (205, 168, 145))
        orig_bgr = service.decode_image(portrait)
        cases = [
            ("lipstick", "#c0392b", "0.8"),
            ("blush", "#ff69b4", "0.7"),
            ("eyeshadow", "#4a0e2e", "0.8"),
            ("foundation", "#8b5e3c", "0.6"),
        ]
        with (
            patch.object(service.face_mesh, "process", return_value=self.face_result),
            patch.object(service.segmentor, "process", return_value=self.seg_result),
        ):
            for makeup_type, color, intensity in cases:
                with self.subTest(makeup_type=makeup_type):
                    response = self.client.post(
                        "/process/makeup",
                        data={"makeup_type": makeup_type, "color": color, "intensity": intensity},
                        files={"image": ("face.jpg", portrait, "image/jpeg")},
                    )
                    self.assertEqual(response.status_code, 200)
                    payload = response.json()
                    self.assertTrue(payload["success"])
                    self.assertEqual(payload["makeup_type"], makeup_type)
                    self.assertEqual(payload["applied_layers"], [makeup_type])
                    self.assertTrue(payload["result_image"].startswith("data:image/jpeg;base64,"))
                    decoded = base64.b64decode(payload["result_image"].split(",", 1)[1])
                    out_bgr = service.decode_image(decoded)
                    self.assertEqual(out_bgr.shape, orig_bgr.shape)
                    self.assertGreater(float(np.abs(out_bgr.astype(float) - orig_bgr.astype(float)).mean()), 0.05)

    def test_multi_layer_applies_in_natural_order(self):
        portrait = make_jpeg_bytes((256, 256), (205, 168, 145))
        layers = [
            {"makeup_type": "lipstick", "color": "#c0392b", "intensity": 0.75},
            {"makeup_type": "foundation", "color": "#d4a574", "intensity": 0.35},
            {"makeup_type": "eyeshadow", "color": "#4a0e2e", "intensity": 0.6},
            {"makeup_type": "blush", "color": "#ff69b4", "intensity": 0.45},
        ]
        with (
            patch.object(service.face_mesh, "process", return_value=self.face_result),
            patch.object(service.segmentor, "process", return_value=self.seg_result),
        ):
            response = self.client.post(
                "/process/makeup",
                data={"layers": json.dumps(layers)},
                files={"image": ("face.jpg", portrait, "image/jpeg")},
            )
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["applied_layers"], ["foundation", "blush", "eyeshadow", "lipstick"])
        self.assertTrue(payload["result_image"].startswith("data:image/jpeg;base64,"))

    def test_duplicate_or_invalid_layers_are_rejected(self):
        portrait = make_jpeg_bytes((128, 128))
        duplicate = [
            {"makeup_type": "lipstick", "color": "#c0392b", "intensity": 0.7},
            {"makeup_type": "lipstick", "color": "#e91e8c", "intensity": 0.5},
        ]
        response = self.client.post(
            "/process/makeup",
            data={"layers": json.dumps(duplicate)},
            files={"image": ("face.jpg", portrait, "image/jpeg")},
        )
        self.assertEqual(response.status_code, 400)

        bad_json = self.client.post(
            "/process/makeup",
            data={"layers": "not-json"},
            files={"image": ("face.jpg", portrait, "image/jpeg")},
        )
        self.assertEqual(bad_json.status_code, 400)

    def test_decode_image_transposes_exif_orientation(self):
        # 200x100 landscape image tagged with EXIF Orientation=6 (rotate 90 CW -> 100x200 portrait)
        rotated = make_jpeg_bytes((200, 100), exif_orientation=6)
        decoded = service.decode_image(rotated)
        self.assertEqual(decoded.shape[:2], (200, 100))

    def test_internal_processing_errors_do_not_leak_exception_details(self):
        portrait = make_jpeg_bytes((256, 256))
        with (
            patch.object(service.face_mesh, "process", return_value=self.face_result),
            patch.dict(service.EFFECT_HANDLERS, {"lipstick": lambda *_: (_ for _ in ()).throw(RuntimeError("secret-internal-path"))}),
        ):
            response = self.client.post(
                "/process/makeup",
                data=self.fields,
                files={"image": ("face.jpg", portrait, "image/jpeg")},
            )
        self.assertEqual(response.status_code, 500)
        self.assertNotIn("secret-internal-path", response.json()["detail"])


if __name__ == "__main__":
    unittest.main()
