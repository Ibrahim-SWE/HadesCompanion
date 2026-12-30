import type { Picture } from "@sveltejs/enhanced-img";
import { createImageLoader } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>("/src/lib/assets/cards/*.webp", {
  import: "default",
  query: { enhanced: true, format: "avif;webp" },
});

export function resolveCardImagePath(imageFile: string): string {
  return `/src/lib/assets/cards/${imageFile}`;
}

export const loadCardImage = createImageLoader(
  loaders,
  resolveCardImagePath,
).load;
