import type { Picture } from "@sveltejs/enhanced-img";
import { createImageLoader } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>("/src/lib/assets/weapons/**/*.webp", {
  import: "default",
  query: { enhanced: true, format: "avif;webp" },
});

export function resolveWeaponImagePath(imagePath: string): string {
  return `/src/lib/assets/weapons/${imagePath}`;
}

export const loadWeaponImage = createImageLoader(
  loaders,
  resolveWeaponImagePath,
).load;
