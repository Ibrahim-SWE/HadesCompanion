import type { Picture } from "@sveltejs/enhanced-img";
import { createImageLoader } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>("/src/lib/assets/gods/*.webp", {
  import: "default",
  query: { enhanced: true, format: "avif;webp" },
});

export function resolveGodImagePath(godName: string): string {
  return `/src/lib/assets/gods/${godName}.webp`;
}

export const loadGodImage = createImageLoader(
  loaders,
  resolveGodImagePath,
).load;
