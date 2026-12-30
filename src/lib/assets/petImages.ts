import type { Picture } from "@sveltejs/enhanced-img";
import { createImageLoader } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>("/src/lib/assets/pets/**/*.webp", {
  import: "default",
  query: { enhanced: true, format: "avif;webp" },
});

export function resolvePetImagePath(imageFile: string): string {
  return `/src/lib/assets/pets/${imageFile}`;
}

export const loadPetImage = createImageLoader(
  loaders,
  resolvePetImagePath,
).load;
