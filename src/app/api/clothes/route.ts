import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { Client } from "@gradio/client";
import { requireApiUser } from "@/lib/auth/server";
import { GARMENTS } from "@/lib/studio/catalog";
import { imageError, parseSeed } from "@/lib/studio/validation";
import {
  abortable,
  extractGarmentResult,
  readResultImage,
} from "@/lib/server/inference";
import { checkRateLimit, rateLimitResponse } from "@/lib/server/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 120;

async function resolveCatalogGarment(
  garmentId: string,
): Promise<{ file: File; description: string } | null> {
  const garment = GARMENTS.find((item) => item.id === garmentId);
  if (!garment) return null;
  const relativePath = garment.src.replace(/^\/+/, "");
  const absolutePath = path.join(process.cwd(), "public", relativePath);
  const bytes = await readFile(absolutePath);
  const ext = path.extname(relativePath).toLowerCase();
  const mime =
    ext === ".webp"
      ? "image/webp"
      : ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : "image/png";
  return {
    file: new File([bytes], path.basename(relativePath), { type: mime }),
    description: garment.description,
  };
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.response) return auth.response;

  const limit = checkRateLimit("clothes", auth.user.id);
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds);

  if (Number(request.headers.get("content-length")) > 12 * 1024 * 1024)
    return NextResponse.json(
      { error: "Upload is too large. Each image must be smaller than 5 MB." },
      { status: 413 },
    );
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Send your photo and garment as multipart form data." },
      { status: 400 },
    );
  }

  const person = form.get("person_image");
  const personErr = imageError(person, "Your photo");
  if (personErr)
    return NextResponse.json({ error: personErr }, { status: 400 });

  let seed: number;
  try {
    seed = parseSeed(form.get("seed"), 42);
  } catch (cause) {
    return NextResponse.json(
      { error: cause instanceof Error ? cause.message : "Invalid seed." },
      { status: 400 },
    );
  }

  let garmentFile: File;
  let garmentDescription: string;
  const garmentId = form.get("garment_id");

  if (typeof garmentId === "string" && garmentId.trim() !== "") {
    try {
      const resolved = await resolveCatalogGarment(garmentId.trim());
      if (!resolved) {
        return NextResponse.json(
          { error: "Choose a valid garment from the collection." },
          { status: 400 },
        );
      }
      garmentFile = resolved.file;
      garmentDescription = resolved.description;
    } catch (cause) {
      console.error("[api/clothes] Catalog asset load failed", {
        garmentId,
        reason: cause instanceof Error ? cause.message : String(cause),
      });
      return NextResponse.json(
        { error: "This catalog garment couldn’t be loaded right now." },
        { status: 500 },
      );
    }
  } else {
    const garment = form.get("cloth_image");
    const garmentErr = imageError(garment, "Garment");
    if (garmentErr)
      return NextResponse.json({ error: garmentErr }, { status: 400 });
    const description = form.get("garment_description");
    if (
      typeof description !== "string" ||
      !description.trim() ||
      description.length > 200
    ) {
      return NextResponse.json(
        { error: "Choose a garment with a valid description." },
        { status: 400 },
      );
    }
    garmentFile = garment as File;
    garmentDescription = description.trim();
  }

  const signal = AbortSignal.any([
    request.signal,
    AbortSignal.timeout(110_000),
  ]);
  let client: Client | undefined;
  try {
    const connection = await abortable(
      Client.connect("yisol/IDM-VTON", {
        token: process.env.HUGGINGFACE_TOKEN as `hf_${string}` | undefined,
      }).then((connection) => {
        if (signal.aborted) connection.close();
        return connection;
      }),
      signal,
    );
    client = connection;
    const prediction = connection.predict("/tryon", {
      dict: { background: person as File, layers: [], composite: null },
      garm_img: garmentFile,
      garment_des: garmentDescription,
      is_checked: true,
      is_checked_crop: false,
      denoise_steps: 30,
      seed,
    });
    const result = await abortable(prediction, signal);
    const url = extractGarmentResult(result.data);
    if (!url) {
      console.error("[api/clothes] Empty model output");
      return NextResponse.json(
        { error: "The wardrobe model didn’t return an image. Please retry." },
        { status: 502 },
      );
    }
    const image = await readResultImage(url, signal);
    return NextResponse.json({ success: true, result_image: image });
  } catch (cause) {
    console.error("[api/clothes] Inference failed", {
      aborted: signal.aborted,
      reason: cause instanceof Error ? cause.message : String(cause),
    });
    return NextResponse.json(
      {
        error: signal.aborted
          ? "The wardrobe model is taking longer than expected. Please try again shortly."
          : "The wardrobe model is currently busy or unavailable. Your photo and outfit choices are ready for a retry.",
      },
      { status: signal.aborted ? 504 : 503 },
    );
  } finally {
    client?.close();
  }
}
