import type { Picture } from "@sveltejs/enhanced-img";
import { createImageLoader } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>(
  "/src/lib/assets/incantations/*.webp",
  {
    import: "default",
    query: { enhanced: true, format: "avif;webp" },
  },
);

export function resolveIncantationImagePath(imageFile: string): string {
  return `/src/lib/assets/incantations/${imageFile}`;
}

export const loadIncantationImage = createImageLoader(
  loaders,
  resolveIncantationImagePath,
).load;
