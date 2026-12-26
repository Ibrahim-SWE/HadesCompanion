import type { Picture } from "@sveltejs/enhanced-img";
import { loadCachedPicture } from "./imageLoadUtils";

export type Hades1AssetCategory =
  "gods" | "weapons" | "aspects" | "hammers" | "keepsakes" | "icons";

const loaders = import.meta.glob<Picture>(
  "/src/lib/assets/hades1/{gods,weapons,aspects,hammers,keepsakes,icons}/*.webp",
  {
    import: "default",
    query: { enhanced: true, format: "avif;webp" },
  },
);

const cache = new Map<string, Picture>();
const inFlight = new Map<string, Promise<Picture | null>>();

export function slugHades1Asset(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function resolveHades1AssetPath(
  category: Hades1AssetCategory,
  id: string,
): string {
  return `/src/lib/assets/hades1/${category}/${id}.webp`;
}

export async function loadHades1Asset(
  category: Hades1AssetCategory,
  id: string,
): Promise<Picture | null> {
  return loadCachedPicture(
    loaders,
    cache,
    inFlight,
    resolveHades1AssetPath(category, id),
  );
}
