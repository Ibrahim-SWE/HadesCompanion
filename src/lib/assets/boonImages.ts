import type { Picture } from "@sveltejs/enhanced-img";
import { createImageLoader } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>("/src/lib/assets/boons/**/*.webp", {
  import: "default",
  query: { enhanced: true, format: "avif;webp" },
});

export const loadBoonImage = createImageLoader(loaders).load;
export { resolveBoonImagePath } from "./boonPaths";
