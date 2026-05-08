import { STATIC_IMAGE_ASSETS } from "./imageManifest";
import type { ImageAsset } from "./types";

type ImageListResponse = {
  images?: ImageAsset[];
};

function isImageAsset(value: unknown): value is ImageAsset {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.path === "string" &&
    typeof candidate.url === "string" &&
    typeof candidate.width === "number" &&
    typeof candidate.height === "number"
  );
}

export async function loadImageAssets(fetchImpl: typeof fetch = fetch): Promise<ImageAsset[]> {
  try {
    const response = await fetchImpl("/api/images");
    if (!response.ok) {
      throw new Error(`Image API failed: ${response.status}`);
    }

    const payload = (await response.json()) as ImageListResponse;
    if (!Array.isArray(payload.images) || !payload.images.every(isImageAsset)) {
      throw new Error("Image API returned an invalid payload");
    }

    return [...payload.images].sort((a, b) => a.path.localeCompare(b.path, "zh-Hans-CN"));
  } catch {
    return STATIC_IMAGE_ASSETS;
  }
}
