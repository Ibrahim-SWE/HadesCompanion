import type { Picture } from "@sveltejs/enhanced-img";
import { createImageLoader } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>(
  "/src/lib/assets/hades1/boons/*.webp",
  {
    import: "default",
    query: { enhanced: true, format: "avif;webp" },
  },
);

export function resolveHades1BoonImagePath(id: string): string {
  return `/src/lib/assets/hades1/boons/${id}.webp`;
}

export const loadHades1BoonImage = createImageLoader(
  loaders,
  resolveHades1BoonImagePath,
).load;
