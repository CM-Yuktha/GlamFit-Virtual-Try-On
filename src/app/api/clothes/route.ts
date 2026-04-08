import { NextRequest, NextResponse } from "next/server";
import { Client } from "@gradio/client";

export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const personImage = formData.get("person_image") as File | null;
    const clothImage  = formData.get("cloth_image")  as File | null;
    const garmentDescription =
      (formData.get("garment_description") as string | null)?.trim() || "A garment";

    if (!personImage || !clothImage) {
      return NextResponse.json(
        { error: "Both person_image and cloth_image are required." },
        { status: 400 }
      );
    }

    // Convert File → ArrayBuffer → Buffer → Blob for Gradio
    const personBuffer  = await personImage.arrayBuffer();
    const clothBuffer   = await clothImage.arrayBuffer();
    const personBlob    = new Blob([personBuffer], { type: personImage.type || "image/jpeg" });
    const garmentBlob   = new Blob([clothBuffer],  { type: clothImage.type  || "image/jpeg" });

    // Connect — the client automatically wakes the space if it's sleeping
    const client = await Client.connect("yisol/IDM-VTON", {
      token: (process.env.HUGGINGFACE_TOKEN as `hf_${string}` | undefined),
    });

    // Call the /tryon endpoint — client handles file upload + SSE internally
    const result = await client.predict("/tryon", {
      dict: {
        background: personBlob,
        layers: [],
        composite: null,
      },
      garm_img:      garmentBlob,
      garment_des:   garmentDescription,
      is_checked:      true,
      is_checked_crop: false,
      denoise_steps:   30,
      seed:            42,
    });

    console.log("[clothes/route] raw result:", JSON.stringify(result).slice(0, 500));

    const data = result.data as Array<unknown>;
    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: "IDM-VTON returned no data." },
        { status: 500 }
      );
    }

    // Extract the image URL from the result
    const extractUrl = (item: unknown): string | null => {
      if (!item) return null;
      if (typeof item === "string") {
        if (item.startsWith("http") || item.startsWith("data:")) return item;
      }
      if (typeof item === "object" && item !== null) {
        const obj = item as Record<string, unknown>;
        if (typeof obj.url  === "string") return obj.url;
        if (typeof obj.path === "string") {
          return obj.path.startsWith("http")
            ? obj.path
            : `https://yisol-idm-vton.hf.space/file=${obj.path}`;
        }
      }
      return null;
    };

    const resultUrl = extractUrl(data[0]);
    if (!resultUrl) {
      console.error("[clothes/route] could not find URL in:", JSON.stringify(data));
      return NextResponse.json(
        { error: "Model finished but returned no image URL.", raw: data },
        { status: 502 }
      );
    }

    console.log("[clothes/route] success:", resultUrl);
    return NextResponse.json({ result_url: resultUrl });

  } catch (err) {
    console.error("[clothes/route] error:", err);
    return NextResponse.json(
      { error: "Internal server error.", detail: String(err) },
      { status: 500 }
    );
  }
}
