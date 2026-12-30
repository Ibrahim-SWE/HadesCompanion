function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const wrapped: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      wrapped.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) wrapped.push(current);
  return wrapped;
}

export async function exportPlanImage(
  lines: readonly string[],
): Promise<string> {
  if (lines.length <= 1) {
    return "Add at least one item to your build before saving an image.";
  }
  try {
    await document.fonts?.ready;
    const scale = 2;
    const width = 960;
    const pad = 56;
    const maxTextWidth = width - pad * 2;
    const measure = document.createElement("canvas").getContext("2d");
    if (!measure) return "Canvas export is unavailable in this browser.";
    const fonts = getComputedStyle(document.documentElement);
    measure.font = `24px ${fonts.getPropertyValue("--font-sans")}`;
    const wrappedLines = lines
      .slice(1)
      .flatMap((line) => wrapText(measure, line, maxTextWidth));
    const height = 196 + wrappedLines.length * 38;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "Canvas export is unavailable in this browser.";
    ctx.scale(scale, scale);
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#240811");
    grad.addColorStop(1, "#070506");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#e6b84d";
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, width - 36, height - 36);
    ctx.fillStyle = "#ffe184";
    ctx.font = `500 36px ${fonts.getPropertyValue("--font-serif")}`;
    ctx.fillText("HADES   /   ESCAPE PLAN", pad, 76);
    ctx.fillStyle = "#ff5f6d";
    ctx.font = "18px monospace";
    ctx.fillText(lines[0], pad, 112);
    ctx.strokeStyle = "#6e1c2b";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, 130);
    ctx.lineTo(width - pad, 130);
    ctx.stroke();
    ctx.font = measure.font;
    ctx.fillStyle = "#faf3e6";
    wrappedLines.forEach((text, i) => ctx.fillText(text, pad, 174 + i * 38));
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "escape-plan.png";
    a.click();
    return "Saved escape-plan.png.";
  } catch {
    return "Could not generate build image.";
  }
}
