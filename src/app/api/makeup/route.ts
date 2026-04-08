import { NextRequest, NextResponse } from "next/server";

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://localhost:8000";

export async function POST(req: NextRequest) {
  try {
    // Parse the incoming multipart form from the browser
    const formData = await req.formData();

    const image = formData.get("image");
    const makeup_type = formData.get("makeup_type");
    const color = formData.get("color");
    const intensity = formData.get("intensity") ?? "0.7";

    // Basic validation
    if (!image || !(image instanceof File)) {
      return NextResponse.json(
        { success: false, error: "No image provided." },
        { status: 400 }
      );
    }

    if (!makeup_type || !color) {
      return NextResponse.json(
        { success: false, error: "makeup_type and color are required." },
        { status: 400 }
      );
    }

    // Forward to Python ML service
    const mlForm = new FormData();
    mlForm.append("image", image);
    mlForm.append("makeup_type", makeup_type as string);
    mlForm.append("color", color as string);
    mlForm.append("intensity", intensity as string);

    const mlResponse = await fetch(`${ML_SERVICE_URL}/process/makeup`, {
      method: "POST",
      body: mlForm,
    });

    if (!mlResponse.ok) {
      const errorData = await mlResponse.json().catch(() => ({}));
      return NextResponse.json(
        {
          success: false,
          error: errorData.detail || "ML service returned an error.",
        },
        { status: mlResponse.status }
      );
    }

    const result = await mlResponse.json();
    return NextResponse.json(result);

  } catch (error) {
    console.error("Makeup API route error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error." },
      { status: 500 }
    );
  }
}