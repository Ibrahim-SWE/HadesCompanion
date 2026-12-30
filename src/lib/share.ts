export type ShareTarget = "reddit" | "x";

export async function copyToClipboard(text: string): Promise<boolean> {
  if (!navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function buildExternalShareUrl(
  target: ShareTarget,
  url: string,
  text: string,
): string {
  return target === "reddit"
    ? `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(text)}`
    : `https://twitter.com/intent/tweet?text=${encodeURIComponent(`${text} ${url}`)}`;
}

export function openShareTarget(
  target: ShareTarget,
  url: string,
  text: string,
): void {
  window.open(
    buildExternalShareUrl(target, url, text),
    "_blank",
    "noopener,noreferrer",
  );
}
