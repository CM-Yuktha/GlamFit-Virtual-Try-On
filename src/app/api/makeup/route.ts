import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/server/rate-limit";
import { imageError, parseMakeupFields } from "@/lib/studio/validation";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function POST(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.response) return auth.response;

  const limit = checkRateLimit("makeup", auth.user.id);
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds);

  if (Number(request.headers.get("content-length")) > 12 * 1024 * 1024)
    return NextResponse.json(
      { error: "Upload is too large. Choose an image smaller than 5 MB." },
      { status: 413 },
    );
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Send a photo using multipart form data." },
      { status: 400 },
    );
  }
  const photo = form.get("image");
  const error = imageError(photo);
  if (error) return NextResponse.json({ error }, { status: 400 });

  let parsed: ReturnType<typeof parseMakeupFields>;
  try {
    parsed = parseMakeupFields(form);
  } catch (cause) {
    return NextResponse.json(
      {
        error:
          cause instanceof Error ? cause.message : "Invalid makeup choices.",
      },
      { status: 400 },
    );
  }

  const outbound = new FormData();
  outbound.set("image", photo as File);
  outbound.set("makeup_type", parsed.type);
  outbound.set("color", parsed.color);
  outbound.set("intensity", String(parsed.intensity));
  if (parsed.layers.length > 1) {
    outbound.set("layers", JSON.stringify(parsed.layers));
  }

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(35_000)]);
  const serviceUrl = (
    process.env.ML_SERVICE_URL || "http://127.0.0.1:8000"
  ).replace(/\/+$/, "");
  try {
    const headers: Record<string, string> = {};
    if (process.env.ML_SERVICE_API_KEY)
      headers["X-API-Key"] = process.env.ML_SERVICE_API_KEY;
    const response = await fetch(`${serviceUrl}/process/makeup`, {
      method: "POST",
      body: outbound,
      headers,
      signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const inputError = [400, 413, 422].includes(response.status);
      if (!inputError) {
        console.error("[api/makeup] Upstream error", {
          status: response.status,
          detail: typeof data?.detail === "string" ? data.detail : null,
        });
      }
      const message =
        typeof data?.detail === "string" && inputError
          ? data.detail
          : "The makeup service is temporarily unavailable. Please try again shortly.";
      return NextResponse.json(
        { error: message },
        { status: inputError ? response.status : 502 },
      );
    }
    if (
      !data?.success ||
      typeof data.result_image !== "string" ||
      !data.result_image.startsWith("data:image/jpeg;base64,")
    ) {
      console.error("[api/makeup] Invalid upstream payload");
      return NextResponse.json(
        {
          error:
            "The makeup service returned an incomplete preview. Please retry.",
        },
        { status: 502 },
      );
    }
    return NextResponse.json({
      success: true,
      result_image: data.result_image,
    });
  } catch (cause) {
    console.error("[api/makeup] Request failed", {
      aborted: signal.aborted,
      reason: cause instanceof Error ? cause.message : String(cause),
    });
    return NextResponse.json(
      {
        error: signal.aborted
          ? "The makeup service took too long. Please try again."
          : "The makeup studio is currently offline. Please try again when the image service is available.",
      },
      { status: signal.aborted ? 504 : 503 },
    );
  }
}
