export const MAX_SIDE = 1280;
/** Decoded-size budget, safely under the Judge API's ~3.7MB cap. */
const MAX_BYTES = 3_000_000;
const QUALITIES = [0.8, 0.7, 0.55, 0.4];

export interface DownscaledImage {
  /** Raw base64 (no data: prefix). */
  base64: string;
  mediaType: "image/jpeg";
  blob: Blob;
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That photo would not open. Try a different one?"));
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not shrink that photo."))),
      "image/jpeg",
      quality,
    ),
  );
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("Could not read that photo."));
    reader.readAsDataURL(blob);
  });
}

/** Downscales to MAX_SIDE on the longest side, JPEG, lowering quality until under the size budget. */
export async function downscaleImage(file: Blob): Promise<DownscaledImage> {
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot shrink photos.");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let blob = await toBlob(canvas, QUALITIES[0]);
  for (const q of QUALITIES.slice(1)) {
    if (blob.size <= MAX_BYTES) break;
    blob = await toBlob(canvas, q);
  }
  if (blob.size > MAX_BYTES) throw new Error("That photo is enormous. Try a smaller one?");
  return { base64: await blobToBase64(blob), mediaType: "image/jpeg", blob };
}
