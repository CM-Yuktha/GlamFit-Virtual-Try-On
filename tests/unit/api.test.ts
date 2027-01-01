import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as makeup } from "@/app/api/makeup/route";
import { POST as clothes } from "@/app/api/clothes/route";
import { isAllowedResultUrl, readResultImage } from "@/lib/server/inference";
import { resetRateLimits } from "@/lib/server/rate-limit";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
  connect: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@gradio/client", () => ({ Client: { connect: mocks.connect } }));

function request(path: string, body?: FormData) {
  return new NextRequest(`http://localhost/api/${path}`, {
    method: "POST",
    body,
  });
}
function makeupForm() {
  const form = new FormData();
  form.set("image", new File(["photo"], "photo.jpg", { type: "image/jpeg" }));
  form.set("makeup_type", "lipstick");
  form.set("color", "#c0392b");
  form.set("intensity", ".75");
  return form;
}

beforeEach(() => {
  resetRateLimits();
  mocks.createClient.mockResolvedValue({ auth: { getUser: mocks.getUser } });
  mocks.getUser.mockResolvedValue({
    data: { user: { id: "user-id" } },
    error: null,
  });
  vi.stubGlobal("fetch", vi.fn());
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("authenticated inference routes", () => {
  it.each([
    ["makeup", makeup],
    ["clothes", clothes],
  ] as const)(
    "rejects anonymous %s requests before processing input",
    async (path, handler) => {
      mocks.getUser.mockResolvedValue({
        data: { user: null },
        error: new Error("Invalid token"),
      });
      expect((await handler(request(path))).status).toBe(401);
      expect(fetch).not.toHaveBeenCalled();
      expect(mocks.connect).not.toHaveBeenCalled();
    },
  );
  it("fails closed when the account service has not been configured", async () => {
    mocks.createClient.mockResolvedValue(null);
    expect((await makeup(request("makeup", makeupForm()))).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("validates image and color fields before contacting the ML service", async () => {
    const form = makeupForm();
    form.set("color", "invalid");
    expect((await makeup(request("makeup", form))).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("joins the configured makeup service URL without a double slash", async () => {
    vi.stubEnv("ML_SERVICE_URL", "http://localhost:8000/");
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({
        success: true,
        result_image: "data:image/jpeg;base64,abc",
      }),
    );
    expect((await makeup(request("makeup", makeupForm()))).status).toBe(200);
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe(
      "http://localhost:8000/process/makeup",
    );
  });
  it("forwards only validated fields and multi-layer payloads to the ML service", async () => {
    const form = makeupForm();
    form.set("untrusted_extra", "should-not-forward");
    form.set(
      "layers",
      JSON.stringify([
        { makeup_type: "lipstick", color: "#c0392b", intensity: 0.75 },
        { makeup_type: "blush", color: "#ff69b4", intensity: 0.45 },
      ]),
    );
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({
        success: true,
        result_image: "data:image/jpeg;base64,abc",
      }),
    );
    const response = await makeup(request("makeup", form));
    expect(response.status).toBe(200);
    const [, init] = vi.mocked(fetch).mock.calls[0];
    const sent = init?.body as FormData;
    expect(sent.get("untrusted_extra")).toBeNull();
    expect(JSON.parse(String(sent.get("layers")))).toHaveLength(2);
  });
  it("preserves recoverable face-detection errors and normalizes successful output", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json(
        { detail: "No face detected. Use a clear frontal face photo." },
        { status: 422 },
      ),
    );
    const failed = await makeup(request("makeup", makeupForm()));
    expect(failed.status).toBe(422);
    expect(await failed.json()).toEqual({
      error: "No face detected. Use a clear frontal face photo.",
    });
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({
        success: true,
        result_image: "data:image/jpeg;base64,abc",
      }),
    );
    const success = await makeup(request("makeup", makeupForm()));
    expect(success.status).toBe(200);
    expect((await success.json()).result_image).toContain("data:image/jpeg");
  });
  it("turns a broken upstream response into a retryable error", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response("not json", { status: 200 }),
    );
    expect((await makeup(request("makeup", makeupForm()))).status).toBe(502);
    vi.mocked(fetch).mockRejectedValueOnce(new Error("Connection refused"));
    expect((await makeup(request("makeup", makeupForm()))).status).toBe(503);
  });
  it("does not mistake an internal service-key failure for an expired user session", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json(
        { detail: "Invalid service credentials." },
        { status: 401 },
      ),
    );
    const response = await makeup(request("makeup", makeupForm()));
    expect(response.status).toBe(502);
    expect((await response.json()).error).toContain("temporarily unavailable");
  });
  it("enforces per-user rate limits with Retry-After headers", async () => {
    vi.mocked(fetch).mockImplementation(async () =>
      Response.json({
        success: true,
        result_image: "data:image/jpeg;base64,abc",
      }),
    );
    for (let i = 0; i < 20; i++) {
      expect((await makeup(request("makeup", makeupForm()))).status).toBe(200);
    }
    const blocked = await makeup(request("makeup", makeupForm()));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThanOrEqual(
      1,
    );

    // A different user has an independent quota.
    mocks.getUser.mockResolvedValueOnce({
      data: { user: { id: "other-user" } },
      error: null,
    });
    expect((await makeup(request("makeup", makeupForm()))).status).toBe(200);
  });
  it("resolves curated garment_id server-side and forwards custom seeds", async () => {
    const form = new FormData();
    form.set(
      "person_image",
      new File(["person"], "person.jpg", { type: "image/jpeg" }),
    );
    form.set("garment_id", "2");
    form.set("seed", "777");
    const predict = vi.fn().mockResolvedValue({
      data: [{ url: "https://yisol-idm-vton.hf.space/file=look.png" }],
    });
    const close = vi.fn();
    mocks.connect.mockResolvedValue({ predict, close });
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2, 3]), {
        headers: { "content-type": "image/png" },
      }),
    );

    const response = await clothes(request("clothes", form));
    expect(response.status).toBe(200);
    expect(predict).toHaveBeenCalledWith(
      "/tryon",
      expect.objectContaining({
        garment_des: "A grey long-sleeved pullover hoodie",
        seed: 777,
      }),
    );
    expect(close).toHaveBeenCalledOnce();
  });
  it("rejects unknown garment_id or invalid seed before contacting Gradio", async () => {
    const badGarment = new FormData();
    badGarment.set(
      "person_image",
      new File(["person"], "person.jpg", { type: "image/jpeg" }),
    );
    badGarment.set("garment_id", "999");
    expect((await clothes(request("clothes", badGarment))).status).toBe(400);

    const badSeed = new FormData();
    badSeed.set(
      "person_image",
      new File(["person"], "person.jpg", { type: "image/jpeg" }),
    );
    badSeed.set("garment_id", "1");
    badSeed.set("seed", "-5");
    expect((await clothes(request("clothes", badSeed))).status).toBe(400);
    expect(mocks.connect).not.toHaveBeenCalled();
  });
  it("validates custom garment uploads and closes the remote client after failure", async () => {
    const form = new FormData();
    form.set(
      "person_image",
      new File(["person"], "person.jpg", { type: "image/jpeg" }),
    );
    expect((await clothes(request("clothes", form))).status).toBe(400);
    expect(mocks.connect).not.toHaveBeenCalled();
    form.set(
      "cloth_image",
      new File(["cloth"], "cloth.png", { type: "image/png" }),
    );
    form.set("garment_description", "A blue shirt");
    const close = vi.fn();
    mocks.connect.mockResolvedValue({
      predict: vi.fn().mockRejectedValue(new Error("Queue full")),
      close,
    });
    expect((await clothes(request("clothes", form))).status).toBe(503);
    expect(close).toHaveBeenCalledOnce();
  });
});

describe("remote image downloads", () => {
  it.each([
    "http://yisol-idm-vton.hf.space/image.png",
    "https://yisol-idm-vton.hf.space.evil.test/image.png",
    "https://127.0.0.1/private",
    "https://user:pass@yisol-idm-vton.hf.space/image.png",
  ])("rejects untrusted image locations: %s", (value) =>
    expect(isAllowedResultUrl(value)).toBe(false),
  );
  it("validates the response type and rejects streamed images over the size limit", async () => {
    const url = "https://yisol-idm-vton.hf.space/file=look.png";
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response("<html />", { headers: { "content-type": "text/html" } }),
    );
    await expect(
      readResultImage(url, new AbortController().signal),
    ).rejects.toThrow(/invalid image/);
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(new Uint8Array(5 * 1024 * 1024 + 1), {
        headers: { "content-type": "image/png" },
      }),
    );
    await expect(
      readResultImage(url, new AbortController().signal),
    ).rejects.toThrow(/limit/);
  });
});
