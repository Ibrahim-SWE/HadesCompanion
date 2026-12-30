import type { Picture } from "@sveltejs/enhanced-img";
import { createImageLoader } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>("/src/lib/assets/misc/*.webp", {
  import: "default",
  query: { enhanced: true, format: "avif;webp" },
});

export function resolveMiscImagePath(imgPath: string): string {
  return `/src/lib/assets/misc/${imgPath}`;
}

const miscLoader = createImageLoader(loaders, resolveMiscImagePath);
export const hasMiscImage = miscLoader.has;
export const loadMiscImage = miscLoader.load;
