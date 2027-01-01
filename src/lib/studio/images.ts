import { imageError } from "./validation";

// Normalize orientation, dimensions, and format once before inference or saving.
export async function preparePhoto(file: File): Promise<File> {
  const error = imageError(file);
  if (error) throw new Error(error);
  const url = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error(
        "This image couldn’t be opened. Try a different JPG, PNG, or WebP file.",
      );
    });
    if (
      !image.naturalWidth ||
      !image.naturalHeight ||
      image.naturalWidth * image.naturalHeight > 32_000_000
    ) {
      throw new Error("Please choose an image with fewer than 32 megapixels.");
    }
    const scale = Math.min(
      1,
      1600 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error(
        "Your browser couldn’t prepare this photo. Please try again.",
      );
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (value) =>
          value
            ? resolve(value)
            : reject(new Error("Couldn’t prepare the image.")),
        "image/jpeg",
        0.9,
      ),
    );
    return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function downloadImage(
  url: string,
  filename = "glamfit-look.jpg",
) {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(
      "Couldn’t download this image. Refresh the page and try again.",
    );
  const blob = await response.blob();
  const extension =
    blob.type === "image/png"
      ? "png"
      : blob.type === "image/webp"
        ? "webp"
        : "jpg";
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename.replace(/\.(?:jpe?g|png|webp)$/i, `.${extension}`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
