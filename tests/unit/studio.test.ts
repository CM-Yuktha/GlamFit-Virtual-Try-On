import { describe, expect, it } from "vitest";
import { initialStudioState, studioReducer } from "@/lib/studio/reducer";
import {
  buildStudioHrefFromSaved,
  downloadFilename,
  lookTitle,
  parseInitialSettings,
  serializeSettings,
} from "@/lib/studio/catalog";
import {
  imageError,
  MAX_IMAGE_BYTES,
  parseMakeupFields,
  parseSeed,
} from "@/lib/studio/validation";
import { isProtectedPath, safeDestination } from "@/lib/auth/redirect";
import type { GeneratedLook } from "@/lib/studio/types";

const photo = {
  file: new File(["photo"], "photo.jpg", { type: "image/jpeg" }),
  url: "blob:original",
};
const result: GeneratedLook = {
  id: "look",
  image: "data:image/jpeg;base64,abc",
  title: "Crimson lipstick",
  settings: {
    kind: "makeup",
    makeupType: "lipstick",
    colorHex: "#c0392b",
    colorName: "Crimson",
    intensity: 0.75,
    layers: [
      {
        makeupType: "lipstick",
        colorHex: "#c0392b",
        colorName: "Crimson",
        intensity: 0.75,
      },
    ],
  },
};

describe("photo-first studio transitions", () => {
  it("prevents skipping photo upload or going to a result that does not exist", () => {
    expect(
      studioReducer(initialStudioState, { type: "navigate", step: 2 }),
    ).toEqual(initialStudioState);
    expect(
      studioReducer(initialStudioState, { type: "navigate", step: 3 }),
    ).toEqual(initialStudioState);
    expect(studioReducer(initialStudioState, { type: "start" })).toEqual(
      initialStudioState,
    );
  });
  it("locks steps while generating, then invalidates a result when the style changes", () => {
    const uploaded = studioReducer(initialStudioState, {
      type: "photo",
      photo,
    });
    expect(uploaded.step).toBe(2);
    const processing = studioReducer(uploaded, { type: "start" });
    expect(studioReducer(processing, { type: "navigate", step: 1 })).toEqual(
      processing,
    );
    const done = studioReducer(processing, { type: "success", result });
    expect(done.result?.settings).toEqual(result.settings);
    expect(studioReducer(done, { type: "style" }).result).toBeNull();
  });
  it("ignores a response after cancellation and keeps the photo for a retry", () => {
    const uploading = studioReducer(initialStudioState, {
      type: "photo",
      photo,
    });
    const cancelled = studioReducer(
      studioReducer(uploading, { type: "start" }),
      { type: "cancel" },
    );
    expect(cancelled.photo).toEqual(photo);
    expect(cancelled.step).toBe(2);
    expect(studioReducer(cancelled, { type: "success", result })).toEqual(
      cancelled,
    );
    expect(
      studioReducer(cancelled, { type: "failure", error: "Late error" }),
    ).toEqual(cancelled);
  });
  it("replacing a photo clears an existing result and its error", () => {
    const replacement = { ...photo, url: "blob:replacement" };
    const changed = studioReducer(
      {
        ...initialStudioState,
        photo,
        result,
        step: 3,
        status: "done",
        error: "Old error",
      },
      { type: "photo", photo: replacement },
    );
    expect(changed).toMatchObject({
      photo: replacement,
      result: null,
      error: "",
      step: 2,
      status: "idle",
    });
  });
});

describe("uploaded images, makeup layers, and seeds", () => {
  it("rejects non-files, empty files, unsupported types, and oversized images", () => {
    expect(imageError("not-a-file")).toMatch(/required/);
    expect(
      imageError(new File([], "empty.jpg", { type: "image/jpeg" })),
    ).toMatch(/required/);
    expect(
      imageError(new File(["svg"], "photo.svg", { type: "image/svg+xml" })),
    ).toMatch(/JPG, PNG, or WebP/);
    expect(
      imageError(
        new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], "large.jpg", {
          type: "image/jpeg",
        }),
      ),
    ).toMatch(/5 MB/);
    expect(imageError(photo.file)).toBeNull();
  });
  it.each(["", "NaN", "Infinity", "-0.1", "1.1"])(
    "rejects invalid intensity %s",
    (intensity) => {
      const form = new FormData();
      form.set("makeup_type", "lipstick");
      form.set("color", "#c0392b");
      form.set("intensity", intensity);
      expect(() => parseMakeupFields(form)).toThrow(/Intensity/);
    },
  );
  it("accepts zero intensity and rejects an unknown makeup type or invalid hex color", () => {
    const form = new FormData();
    form.set("makeup_type", "lipstick");
    form.set("color", "#c0392b");
    form.set("intensity", "0");
    expect(parseMakeupFields(form).intensity).toBe(0);
    form.set("color", "#xyzxyz");
    expect(() => parseMakeupFields(form)).toThrow(/color/);
    form.set("makeup_type", "filter");
    expect(() => parseMakeupFields(form)).toThrow(/type/);
  });
  it("parses multi-layer makeup payloads and rejects duplicate or invalid layers", () => {
    const form = new FormData();
    form.set(
      "layers",
      JSON.stringify([
        { makeup_type: "lipstick", color: "#C0392B", intensity: 0.75 },
        { makeup_type: "blush", color: "#ff69b4", intensity: 0.4 },
      ]),
    );
    const parsed = parseMakeupFields(form);
    expect(parsed.layers).toEqual([
      { makeup_type: "lipstick", color: "#c0392b", intensity: 0.75 },
      { makeup_type: "blush", color: "#ff69b4", intensity: 0.4 },
    ]);

    form.set(
      "layers",
      JSON.stringify([
        { makeup_type: "lipstick", color: "#c0392b", intensity: 0.75 },
        { makeup_type: "lipstick", color: "#e91e8c", intensity: 0.5 },
      ]),
    );
    expect(() => parseMakeupFields(form)).toThrow(/once/);

    form.set("layers", "not-json");
    expect(() => parseMakeupFields(form)).toThrow(/layers/);
  });
  it("validates wardrobe seed integers and falls back to default", () => {
    expect(parseSeed(null)).toBe(42);
    expect(parseSeed("")).toBe(42);
    expect(parseSeed("1337")).toBe(1337);
    expect(() => parseSeed("-1")).toThrow(/Seed/);
    expect(() => parseSeed("3.14")).toThrow(/Seed/);
    expect(() => parseSeed("abc")).toThrow(/Seed/);
  });
});

describe("catalog metadata, serialization, and deep links", () => {
  it("generates descriptive titles and sanitized download filenames", () => {
    expect(lookTitle(result.settings)).toBe("Crimson lipstick");
    expect(downloadFilename("Crimson lipstick + blush", "makeup")).toBe(
      "glamfit-crimson-lipstick-blush.jpg",
    );
    expect(downloadFilename("!!!", "clothes")).toBe("glamfit-clothes.jpg");
  });
  it("serializes custom garment settings without File handles and restores studio URLs", () => {
    const customSettings = {
      kind: "clothes" as const,
      garmentId: null,
      customGarment: {
        file: photo.file,
        url: "blob:garment",
        name: "Cream Blazer",
        description: "A tailored cream blazer",
      },
      seed: 99,
    };
    const serialized = serializeSettings(customSettings);
    expect(serialized).toEqual({
      kind: "clothes",
      garmentId: null,
      seed: 99,
      customGarmentName: "Cream Blazer",
      customGarmentDescription: "A tailored cream blazer",
    });

    const href = buildStudioHrefFromSaved(
      "makeup",
      serializeSettings(result.settings),
    );
    const query = new URL(href, "http://localhost").searchParams;
    const restored = parseInitialSettings("makeup", {
      layers: query.get("layers") ?? undefined,
    });
    expect(restored.kind).toBe("makeup");
    if (restored.kind === "makeup") {
      expect(restored.layers[0]).toMatchObject({
        makeupType: "lipstick",
        colorHex: "#c0392b",
        intensity: 0.75,
      });
    }
  });
});

describe("account redirects", () => {
  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/auth/callback",
    "/looks?next=https://evil.example",
    undefined,
  ])("rejects an untrusted destination %s", (value) =>
    expect(safeDestination(value)).toBe("/select"),
  );
  it("preserves studio destinations and guards their child paths", () => {
    expect(safeDestination("/clothes")).toBe("/clothes");
    expect(isProtectedPath("/looks/private")).toBe(true);
    expect(isProtectedPath("/tryon")).toBe(true);
    expect(isProtectedPath("/looksomething")).toBe(false);
    expect(isProtectedPath("/")).toBe(false);
  });
});
