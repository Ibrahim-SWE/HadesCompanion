import type { Picture } from "@sveltejs/enhanced-img";
import { loadCachedPicture } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>("/src/lib/assets/misc/*.webp", {
  import: "default",
  query: { enhanced: true, format: "avif;webp" },
});

const cache = new Map<string, Picture>();
const inFlight = new Map<string, Promise<Picture | null>>();

export function resolveMiscImagePath(imgPath: string): string {
  return `/src/lib/assets/misc/${imgPath}`;
}

export function hasMiscImage(imgPath: string): boolean {
  return Object.hasOwn(loaders, resolveMiscImagePath(imgPath));
}

export async function loadMiscImage(imgPath: string): Promise<Picture | null> {
  return loadCachedPicture(
    loaders,
    cache,
    inFlight,
    resolveMiscImagePath(imgPath),
  );
}
