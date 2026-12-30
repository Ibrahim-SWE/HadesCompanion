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
    ["/hades1/boons", "hades1"],
    ["/hades2/gods/Zeus", "hades2"],
  ]) {
    await page.goto(path);
    const image = await page
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    expect(image).toMatch(/^https:\/\//);
    const { pathname } = new URL(image!);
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
