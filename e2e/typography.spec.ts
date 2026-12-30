import { once } from "node:events";
import { createServer } from "node:http";
import { expect, test } from "@playwright/test";
import { seedSpoilers } from "./helpers";

test("the split skull stays in the browser tab across both games", async ({
  page,
}) => {
  await seedSpoilers(page);
  await page.goto("/");
  const icon = page.locator('link[rel="icon"]');
  const favicon = new URL("/home-favicon.png", page.url()).href;
  await expect(icon).toHaveJSProperty("href", favicon);
  for (const game of ["hades1", "hades2"]) {
    await page.locator(`.gates a[href="/${game}"]`).click();
    await expect(page).toHaveURL(new URL(`/${game}`, page.url()).href);
    await expect(icon).toHaveJSProperty("href", favicon);
    await page
      .getByRole("link", { name: "Hades Companion", exact: true })
      .click();
    await expect(page.locator(".gates")).toBeVisible();
    await expect(icon).toHaveJSProperty("href", favicon);
  }
});

test("both games load their heading, body and character fonts", async ({
  page,
}) => {
  await seedSpoilers(page);
  for (const game of ["hades1", "hades2"]) {
    await page.goto(`/${game}/gods`);
    for (const [selector, family] of [
      ["h1", "Spectral SC"],
      ["header p", "Lato"],
      ["h2", "Caesar Dressing"],
    ]) {
      const element = page.locator(selector).first();
      await expect(element).toHaveCSS("font-family", new RegExp(family));
      expect(
        await element.evaluate(async (el) => {
          const { fontWeight, fontFamily } = getComputedStyle(el);
          return (await document.fonts.load(`${fontWeight} 16px ${fontFamily}`))
            .length;
        }),
      ).toBeGreaterThan(0);
    }
  }
});

test("social cards are available before scripts run", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  for (const [path, card] of [
    ["/", "home"],
    ["/hades1", "hades1"],
    ["/hades1/boons", "hades1"],
    ["/hades2/gods/Zeus", "hades2"],
  ]) {
    await page.goto(path);
    const image = await page
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    expect(image).toMatch(/^https:\/\//);
    const { origin, pathname } = new URL(image!);
    if (baseURL?.startsWith("https://"))
      expect(origin).toBe(new URL(baseURL).origin);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      "content",
      origin + path,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      origin + path,
    );
    expect(pathname).toBe(`/og/${card}.jpg`);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      "content",
      image!,
    );
    const response = await page.goto(pathname);
    expect(response?.headers()["content-type"]).toContain("image/jpeg");
    await expect(page.locator("img")).toHaveJSProperty("naturalWidth", 1200);
    await expect(page.locator("img")).toHaveJSProperty("naturalHeight", 630);
  }
  await page.close();
});

test("another site can embed the social images only", async ({
  page,
  request,
}) => {
  const { origin } = new URL((await request.get("/")).url());
  // A real second origin lets Chrome identify both local sites as loopback.
  const reader = createServer((_, res) => {
    res.writeHead(200, { "Content-Type": "text/html" }).end("<body></body>");
  });
  reader.listen(0, "127.0.0.1");
  try {
    await once(reader, "listening");
    const address = reader.address();
    if (!address || typeof address === "string")
      throw new Error("Missing port");
    await page.goto(`http://127.0.0.1:${address.port}/`);
  } finally {
    reader.close();
  }
  for (const card of ["home", "hades1", "hades2"]) {
    const src = `${origin}/og/${card}.jpg`;
    const size = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, src);
    expect(size).toEqual([1200, 630]);
  }
  const icon = await request.get("/home-favicon.png");
  expect(icon.headers()["cross-origin-resource-policy"]).toBe("same-origin");
});
