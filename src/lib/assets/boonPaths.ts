export function resolveBoonImagePath(
  godFolder: string,
  imagePath: string,
): string {
  return imagePath.includes("/")
    ? `/src/lib/assets/boons/${imagePath}`
    : `/src/lib/assets/boons/${godFolder}/${imagePath}`;
}
