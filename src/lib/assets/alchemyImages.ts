import type { Picture } from "@sveltejs/enhanced-img";
import { createImageLoader } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>("/src/lib/assets/alchemy/*.webp", {
  import: "default",
  query: { enhanced: true, format: "avif;webp" },
});

export function resolveAlchemyImagePath(imageFile: string): string {
  return `/src/lib/assets/alchemy/${imageFile}`;
}

export const loadAlchemyImage = createImageLoader(
  loaders,
  resolveAlchemyImagePath,
).load;
