import type { Picture } from "@sveltejs/enhanced-img";
import { createImageLoader } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>("/src/lib/assets/tools/*.webp", {
  import: "default",
  query: { enhanced: true, format: "avif;webp" },
});

export function resolveToolImagePath(imageFile: string): string {
  return `/src/lib/assets/tools/${imageFile}`;
}

export const loadToolImage = createImageLoader(
  loaders,
  resolveToolImagePath,
).load;
