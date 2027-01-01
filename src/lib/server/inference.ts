import { MAX_IMAGE_BYTES } from "@/lib/studio/validation";

export function abortable<T>(
  promise: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const abort = () =>
      reject(signal.reason || new DOMException("Aborted", "AbortError"));
    if (signal.aborted) {
      void promise.catch(() => {});
      abort();
      return;
    }
    signal.addEventListener("abort", abort, { once: true });
    promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", abort));
  });
}

export function extractGarmentResult(data: unknown): string | null {
  if (!Array.isArray(data) || !data[0]) return null;
  const item = data[0];
  if (typeof item === "string") return item;
  if (typeof item === "object" && item !== null) {
    if (typeof item.url === "string") return item.url;
    if (typeof item.path === "string")
      return item.path.startsWith("https://")
        ? item.path
        : `https://yisol-idm-vton.hf.space/file=${item.path}`;
  }
  return null;
}

export function isAllowedResultUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      (url.hostname === "yisol-idm-vton.hf.space" ||
        url.hostname === "huggingface.co" ||
        url.hostname.endsWith(".huggingface.co"))
    );
  } catch {
    return false;
  }
}

// Materialize remote output while it is available: browsers receive one stable
// image contract, and saving/downloading doesn't depend on Gradio CORS or URLs.
export async function readResultImage(url: string, signal: AbortSignal) {
  if (!isAllowedResultUrl(url)) throw new Error("Unexpected result host.");
  const response = await fetch(url, { signal, redirect: "error" });
  const type = response.headers.get("content-type")?.split(";")[0].trim();
  if (
    !response.ok ||
    !type ||
    !["image/jpeg", "image/png", "image/webp"].includes(type)
  )
    throw new Error("Model returned an invalid image.");
  if (Number(response.headers.get("content-length")) > MAX_IMAGE_BYTES)
    throw new Error("Result exceeds image limit.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty model response.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMAGE_BYTES) {
        await reader.cancel();
        throw new Error("Result exceeds image limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) throw new Error("Empty model image.");
  return `data:${type};base64,${Buffer.concat(chunks).toString("base64")}`;
}
