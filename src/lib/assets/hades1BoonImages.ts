import type { Picture } from "@sveltejs/enhanced-img";
import { loadCachedPicture } from "./imageLoadUtils";

const loaders = import.meta.glob<Picture>(
  "/src/lib/assets/hades1/boons/*.webp",
  {
    import: "default",
    query: { enhanced: true, format: "avif;webp" },
  },
);

const cache = new Map<string, Picture>();
const inFlight = new Map<string, Promise<Picture | null>>();

export function resolveHades1BoonImagePath(id: string): string {
  return `/src/lib/assets/hades1/boons/${id}.webp`;
}

export async function loadHades1BoonImage(id: string): Promise<Picture | null> {
  return loadCachedPicture(
    loaders,
    cache,
    inFlight,
    resolveHades1BoonImagePath(id),
  );
}
