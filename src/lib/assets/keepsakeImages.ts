import type { Picture } from "@sveltejs/enhanced-img";
import { createImageLoader } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>("/src/lib/assets/keepsakes/*.webp", {
  import: "default",
  query: { enhanced: true, format: "avif;webp" },
});

export function resolveKeepsakeImagePath(imageFile: string): string {
  return `/src/lib/assets/keepsakes/${imageFile}`;
}

export const loadKeepsakeImage = createImageLoader(
  loaders,
  resolveKeepsakeImagePath,
).load;
