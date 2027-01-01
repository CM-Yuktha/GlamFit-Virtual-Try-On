import type { Json } from "@/lib/supabase/database";
import type {
  MakeupLayer,
  MakeupSettings,
  MakeupType,
  StudioKind,
  StudioSettings,
} from "./types";

export const MAKEUP_TYPES: { id: MakeupType; label: string }[] = [
  { id: "lipstick", label: "Lipstick" },
  { id: "blush", label: "Blush" },
  { id: "eyeshadow", label: "Eyeshadow" },
  { id: "foundation", label: "Foundation" },
];

export const MAKEUP_COLORS: Record<
  MakeupType,
  { name: string; hex: string }[]
> = {
  lipstick: [
    { name: "Crimson", hex: "#c0392b" },
    { name: "Rose", hex: "#e91e8c" },
    { name: "Berry", hex: "#8e24aa" },
    { name: "Coral", hex: "#ff6b6b" },
    { name: "Nude", hex: "#c68642" },
    { name: "Plum", hex: "#4a0e2e" },
    { name: "Orange", hex: "#e64a19" },
    { name: "Cherry", hex: "#880e4f" },
  ],
  blush: [
    { name: "Peach", hex: "#ffb347" },
    { name: "Pink", hex: "#ff69b4" },
    { name: "Rose", hex: "#ff007f" },
    { name: "Coral", hex: "#ff6b6b" },
    { name: "Mauve", hex: "#e0b0ff" },
    { name: "Berry", hex: "#8e24aa" },
    { name: "Bronze", hex: "#cd7f32" },
    { name: "Nude", hex: "#c68642" },
  ],
  eyeshadow: [
    { name: "Smoky", hex: "#1a1a2e" },
    { name: "Bronze", hex: "#cd7f32" },
    { name: "Plum", hex: "#4a0e2e" },
    { name: "Rose", hex: "#e91e8c" },
    { name: "Gold", hex: "#ffd700" },
    { name: "Teal", hex: "#008080" },
    { name: "Copper", hex: "#b87333" },
    { name: "Navy", hex: "#000080" },
  ],
  foundation: [
    { name: "Porcelain", hex: "#f5e6d3" },
    { name: "Ivory", hex: "#f0d9b5" },
    { name: "Sand", hex: "#e8c99a" },
    { name: "Beige", hex: "#d4a574" },
    { name: "Caramel", hex: "#b8860b" },
    { name: "Mocha", hex: "#8b5e3c" },
    { name: "Espresso", hex: "#6b3a2a" },
    { name: "Ebony", hex: "#3d1c0e" },
  ],
};

export const MAKEUP_PRESETS: {
  id: string;
  name: string;
  summary: string;
  layers: MakeupLayer[];
}[] = [
  {
    id: "natural-glow",
    name: "Natural Glow",
    summary: "Soft skin, warm peach cheek, nude lip",
    layers: [
      {
        makeupType: "foundation",
        colorName: "Sand",
        colorHex: "#e8c99a",
        intensity: 0.25,
      },
      {
        makeupType: "blush",
        colorName: "Peach",
        colorHex: "#ffb347",
        intensity: 0.4,
      },
      {
        makeupType: "lipstick",
        colorName: "Nude",
        colorHex: "#c68642",
        intensity: 0.55,
      },
    ],
  },
  {
    id: "classic-red",
    name: "Classic Red",
    summary: "Signature crimson lip with soft pink blush",
    layers: [
      {
        makeupType: "blush",
        colorName: "Pink",
        colorHex: "#ff69b4",
        intensity: 0.35,
      },
      {
        makeupType: "lipstick",
        colorName: "Crimson",
        colorHex: "#c0392b",
        intensity: 0.8,
      },
    ],
  },
  {
    id: "evening-glam",
    name: "Evening Glam",
    summary: "Smoky lid, bronze cheek, deep plum lip",
    layers: [
      {
        makeupType: "blush",
        colorName: "Bronze",
        colorHex: "#cd7f32",
        intensity: 0.45,
      },
      {
        makeupType: "eyeshadow",
        colorName: "Smoky",
        colorHex: "#1a1a2e",
        intensity: 0.7,
      },
      {
        makeupType: "lipstick",
        colorName: "Plum",
        colorHex: "#4a0e2e",
        intensity: 0.75,
      },
    ],
  },
];

// Central catalog keeps display names, assets, and model prompts together.
export const GARMENTS = [
  {
    id: "1",
    src: "/dresses/dress1.png",
    name: "Top",
    description: "A red sleeveless polka-dot garment",
  },
  {
    id: "2",
    src: "/dresses/dress2.png",
    name: "Hoodie",
    description: "A grey long-sleeved pullover hoodie",
  },
  {
    id: "3",
    src: "/dresses/dress3.png",
    name: "Shirt",
    description: "A blue long-sleeved button-up shirt",
  },
  {
    id: "4",
    src: "/dresses/dress4.png",
    name: "Black T-shirt",
    description: "A black short-sleeved T-shirt",
  },
  {
    id: "5",
    src: "/dresses/dress5.png",
    name: "Sweatshirt",
    description: "A casual long-sleeved sweatshirt",
  },
  {
    id: "6",
    src: "/dresses/dress6.png",
    name: "T-shirt",
    description: "A casual short-sleeved T-shirt",
  },
];

export function defaultLayer(type: MakeupType): MakeupLayer {
  const swatch = MAKEUP_COLORS[type][0];
  const intensity =
    type === "foundation"
      ? 0.35
      : type === "blush"
        ? 0.45
        : type === "eyeshadow"
          ? 0.65
          : 0.75;
  return {
    makeupType: type,
    colorName: swatch.name,
    colorHex: swatch.hex,
    intensity,
  };
}

export function normalizeMakeupLayers(settings: MakeupSettings): MakeupLayer[] {
  if (settings.layers && settings.layers.length > 0) return settings.layers;
  return [
    {
      makeupType: settings.makeupType,
      colorHex: settings.colorHex,
      colorName: settings.colorName,
      intensity: settings.intensity,
    },
  ];
}

export function initialSettings(kind: StudioKind): StudioSettings {
  if (kind === "makeup") {
    const first = defaultLayer("lipstick");
    return {
      kind,
      makeupType: first.makeupType,
      colorName: first.colorName,
      colorHex: first.colorHex,
      intensity: first.intensity,
      layers: [first],
    };
  }
  return { kind, garmentId: null, customGarment: null, seed: 42 };
}

export function lookTitle(settings: StudioSettings): string {
  if (settings.kind === "makeup") {
    const layers = normalizeMakeupLayers(settings);
    if (layers.length === 1) {
      return `${layers[0].colorName} ${layers[0].makeupType}`.slice(0, 100);
    }
    if (layers.length === 2) {
      return `${layers[0].colorName} ${layers[0].makeupType} + ${layers[1].makeupType}`.slice(
        0,
        100,
      );
    }
    return `${layers.length}-layer makeup look`;
  }
  if (settings.customGarment) {
    return (settings.customGarment.name.trim() || "Custom outfit").slice(
      0,
      100,
    );
  }
  return (
    GARMENTS.find((garment) => garment.id === settings.garmentId)?.name ||
    "Outfit"
  );
}

export function downloadFilename(title: string, kind: StudioKind): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `glamfit-${slug || kind}.jpg`;
}

// Convert settings into pure JSON safe for PostgreSQL jsonb storage.
export function serializeSettings(settings: StudioSettings): Json {
  if (settings.kind === "makeup") {
    const layers = normalizeMakeupLayers(settings).map((layer) => ({
      makeupType: layer.makeupType,
      colorHex: layer.colorHex,
      colorName: layer.colorName,
      intensity: layer.intensity,
    }));
    return {
      kind: "makeup",
      makeupType: settings.makeupType,
      colorHex: settings.colorHex,
      colorName: settings.colorName,
      intensity: settings.intensity,
      layers,
    };
  }
  return {
    kind: "clothes",
    garmentId: settings.garmentId,
    seed: settings.seed,
    ...(settings.customGarment
      ? {
          customGarmentName: settings.customGarment.name,
          customGarmentDescription: settings.customGarment.description,
        }
      : {}),
  };
}

export function buildStudioHrefFromSaved(
  kind: StudioKind,
  rawSettings: Json,
): string {
  if (
    !rawSettings ||
    typeof rawSettings !== "object" ||
    Array.isArray(rawSettings)
  ) {
    return kind === "makeup" ? "/tryon" : "/clothes";
  }
  const record = rawSettings as Record<string, unknown>;
  if (kind === "clothes") {
    const garmentId =
      typeof record.garmentId === "string" ? record.garmentId : "";
    return garmentId && GARMENTS.some((g) => g.id === garmentId)
      ? `/clothes?garment=${encodeURIComponent(garmentId)}`
      : "/clothes";
  }
  const params = new URLSearchParams();
  if (Array.isArray(record.layers) && record.layers.length > 0) {
    const compact = record.layers
      .filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === "object",
      )
      .map((item) => ({
        t: item.makeupType,
        c: item.colorHex,
        n: item.colorName,
        i: item.intensity,
      }));
    if (compact.length > 0) {
      params.set("layers", JSON.stringify(compact));
      return `/tryon?${params.toString()}`;
    }
  }
  if (typeof record.makeupType === "string")
    params.set("type", record.makeupType);
  if (typeof record.colorHex === "string") params.set("color", record.colorHex);
  if (typeof record.intensity === "number")
    params.set("intensity", String(record.intensity));
  const query = params.toString();
  return query ? `/tryon?${query}` : "/tryon";
}

export function parseInitialSettings(
  kind: StudioKind,
  searchParams?: Record<string, string | string[] | undefined>,
): StudioSettings {
  const base = initialSettings(kind);
  if (!searchParams) return base;
  const firstParam = (key: string) => {
    const val = searchParams[key];
    return typeof val === "string"
      ? val
      : Array.isArray(val)
        ? val[0]
        : undefined;
  };

  if (kind === "clothes" && base.kind === "clothes") {
    const garment = firstParam("garment");
    if (garment && GARMENTS.some((item) => item.id === garment)) {
      return { ...base, garmentId: garment };
    }
    return base;
  }

  if (kind === "makeup" && base.kind === "makeup") {
    const rawLayers = firstParam("layers");
    if (rawLayers) {
      try {
        const parsed = JSON.parse(rawLayers);
        if (Array.isArray(parsed)) {
          const valid: MakeupLayer[] = [];
          const seen = new Set<MakeupType>();
          for (const item of parsed) {
            if (!item || typeof item !== "object") continue;
            const rec = item as Record<string, unknown>;
            const t = rec.t;
            const c = rec.c;
            const i = Number(rec.i);
            if (
              typeof t === "string" &&
              MAKEUP_TYPES.some((m) => m.id === t) &&
              !seen.has(t as MakeupType) &&
              typeof c === "string" &&
              /^#[\da-f]{6}$/i.test(c) &&
              Number.isFinite(i) &&
              i >= 0 &&
              i <= 1
            ) {
              seen.add(t as MakeupType);
              const matched = MAKEUP_COLORS[t as MakeupType].find(
                (sw) => sw.hex.toLowerCase() === c.toLowerCase(),
              );
              const n =
                typeof rec.n === "string" && rec.n.trim()
                  ? rec.n.trim().slice(0, 30)
                  : matched?.name || c.toUpperCase();
              valid.push({
                makeupType: t as MakeupType,
                colorHex: c.toLowerCase(),
                colorName: n,
                intensity: i,
              });
            }
          }
          if (valid.length > 0) {
            const focus = valid[valid.length - 1];
            return {
              kind: "makeup",
              makeupType: focus.makeupType,
              colorHex: focus.colorHex,
              colorName: focus.colorName,
              intensity: focus.intensity,
              layers: valid,
            };
          }
        }
      } catch {
        // Ignore malformed URL query state and use defaults.
      }
    }

    const type = firstParam("type");
    const color = firstParam("color");
    const intensity = Number(firstParam("intensity"));
    if (type && MAKEUP_TYPES.some((m) => m.id === type)) {
      const mType = type as MakeupType;
      const fallback = defaultLayer(mType);
      const hex =
        color && /^#[\da-f]{6}$/i.test(color)
          ? color.toLowerCase()
          : fallback.colorHex;
      const matched = MAKEUP_COLORS[mType].find(
        (sw) => sw.hex.toLowerCase() === hex,
      );
      const layer: MakeupLayer = {
        makeupType: mType,
        colorHex: hex,
        colorName: matched?.name || hex.toUpperCase(),
        intensity:
          Number.isFinite(intensity) && intensity >= 0 && intensity <= 1
            ? intensity
            : fallback.intensity,
      };
      return {
        kind: "makeup",
        makeupType: layer.makeupType,
        colorHex: layer.colorHex,
        colorName: layer.colorName,
        intensity: layer.intensity,
        layers: [layer],
      };
    }
  }
  return base;
}
