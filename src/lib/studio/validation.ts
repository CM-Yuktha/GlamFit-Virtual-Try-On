import { MAKEUP_TYPES } from "./catalog";
import type { MakeupType } from "./types";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_SEED = 2_147_483_647;

export type MakeupLayerInput = {
  makeup_type: MakeupType;
  color: string;
  intensity: number;
};

export function imageError(file: unknown, label = "Photo"): string | null {
  if (!(file instanceof File) || file.size === 0)
    return `${label} is required.`;
  if (!IMAGE_TYPES.includes(file.type))
    return `${label} must be a JPG, PNG, or WebP image.`;
  if (file.size > MAX_IMAGE_BYTES) return `${label} must be smaller than 5 MB.`;
  return null;
}

function validateLayer(
  type: unknown,
  color: unknown,
  rawIntensity: unknown,
): MakeupLayerInput {
  const intensity =
    typeof rawIntensity === "number"
      ? rawIntensity
      : typeof rawIntensity === "string" && rawIntensity.trim() !== ""
        ? Number(rawIntensity)
        : NaN;
  if (
    typeof type !== "string" ||
    !MAKEUP_TYPES.some((item) => item.id === type)
  )
    throw new Error("Choose a valid makeup type.");
  if (typeof color !== "string" || !/^#[\da-f]{6}$/i.test(color))
    throw new Error("Choose a valid six-digit hex color.");
  if (!Number.isFinite(intensity) || intensity < 0 || intensity > 1)
    throw new Error("Intensity must be between 0 and 1.");
  return {
    makeup_type: type as MakeupType,
    color: color.toLowerCase(),
    intensity,
  };
}

export function parseMakeupFields(form: FormData) {
  const rawLayers = form.get("layers");
  if (typeof rawLayers === "string" && rawLayers.trim() !== "") {
    let decoded: unknown;
    try {
      decoded = JSON.parse(rawLayers);
    } catch {
      throw new Error("Invalid makeup layers payload.");
    }
    if (
      !Array.isArray(decoded) ||
      decoded.length === 0 ||
      decoded.length > MAKEUP_TYPES.length
    ) {
      throw new Error("Choose between 1 and 4 makeup layers.");
    }
    const seen = new Set<MakeupType>();
    const layers = decoded.map((entry) => {
      if (!entry || typeof entry !== "object")
        throw new Error("Invalid makeup layer.");
      const record = entry as Record<string, unknown>;
      const layer = validateLayer(
        record.makeup_type,
        record.color,
        record.intensity,
      );
      if (seen.has(layer.makeup_type))
        throw new Error("Each makeup type can only be applied once per look.");
      seen.add(layer.makeup_type);
      return layer;
    });
    return {
      type: layers[0].makeup_type,
      color: layers[0].color,
      intensity: layers[0].intensity,
      layers,
    };
  }

  const single = validateLayer(
    form.get("makeup_type"),
    form.get("color"),
    form.get("intensity"),
  );
  return {
    type: single.makeup_type,
    color: single.color,
    intensity: single.intensity,
    layers: [single],
  };
}

export function parseSeed(raw: FormDataEntryValue | null, fallback = 42) {
  if (raw === null || (typeof raw === "string" && raw.trim() === "")) {
    return fallback;
  }
  if (typeof raw !== "string") throw new Error("Seed must be a whole number.");
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > MAX_SEED) {
    throw new Error("Seed must be a non-negative integer.");
  }
  return value;
}
