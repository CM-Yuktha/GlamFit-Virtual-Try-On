import { GARMENTS, normalizeMakeupLayers } from "./catalog";
import type { StudioSettings } from "./types";

export class SessionExpiredError extends Error {}

export async function generateLook(
  photo: File,
  settings: StudioSettings,
  signal: AbortSignal,
): Promise<string> {
  const form = new FormData();
  if (settings.kind === "makeup") {
    const layers = normalizeMakeupLayers(settings);
    const primary = layers[0];
    form.set("image", photo);
    form.set("makeup_type", primary.makeupType);
    form.set("color", primary.colorHex);
    form.set("intensity", String(primary.intensity));
    if (layers.length > 1) {
      form.set(
        "layers",
        JSON.stringify(
          layers.map((layer) => ({
            makeup_type: layer.makeupType,
            color: layer.colorHex,
            intensity: layer.intensity,
          })),
        ),
      );
    }
  } else {
    form.set("person_image", photo);
    form.set("seed", String(settings.seed));
    if (settings.customGarment) {
      form.set("cloth_image", settings.customGarment.file);
      form.set(
        "garment_description",
        settings.customGarment.description.trim() || "A stylish garment",
      );
    } else {
      const garment = GARMENTS.find((item) => item.id === settings.garmentId);
      if (!garment) throw new Error("Choose a garment first.");
      // Server loads curated catalog assets directly from disk without a browser re-upload.
      form.set("garment_id", garment.id);
    }
  }
  const response = await fetch(`/api/${settings.kind}`, {
    method: "POST",
    body: form,
    signal,
  });
  const data = await response.json().catch(() => null);
  if (response.status === 401)
    throw new SessionExpiredError(
      "Your session expired. Sign in again to continue.",
    );
  if (!response.ok)
    throw new Error(
      typeof data?.error === "string"
        ? data.error
        : "Generation couldn’t finish. Please try again.",
    );
  if (
    typeof data?.result_image !== "string" ||
    !/^data:image\/(jpeg|png|webp);base64,/.test(data.result_image)
  )
    throw new Error(
      "The studio returned an incomplete preview. Please try again.",
    );
  return data.result_image;
}
