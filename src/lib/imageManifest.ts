import { resolveImageUrl } from "./assetResolver";
import type { ImageAsset } from "./types";

const IMAGE_PATHS = [
  "docs/img/ChatGPT Image 2026年4月28日 14_04_18 (1).png",
  "docs/img/ChatGPT Image 2026年4月28日 14_04_18 (2).png",
  "docs/img/ChatGPT Image 2026年4月28日 14_04_19 (3).png",
  "docs/img/ChatGPT Image 2026年4月28日 14_04_19 (4).png",
  "docs/img/ChatGPT Image 2026年4月28日 14_04_19 (5).png",
  "docs/img/ChatGPT Image 2026年4月28日 14_04_19 (6).png",
  "docs/img/ChatGPT Image 2026年4月28日 14_04_19 (7).png",
  "docs/img/ChatGPT Image 2026年4月28日 14_04_20 (8).png"
];

export const STATIC_IMAGE_ASSETS: ImageAsset[] = IMAGE_PATHS.map((path) => ({
  path,
  url: resolveImageUrl(path),
  width: 1672,
  height: 941,
  alt: path.replace(/^docs\/img\//, "").replace(/\.png$/i, "")
}));
