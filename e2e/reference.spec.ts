import { expect, test } from "@playwright/test";
import { seedSpoilers } from "./helpers";

test("reference pages are crawlable with JavaScript disabled", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  await page.goto("/hades1/boons");
  await page.locator('h2 a[href$="/boons/merciful-end"]').click();
  await expect(page.locator("h1")).toHaveText("Merciful End");
  await expect(page.locator("main")).toContainText("Divine Flourish");
  await expect(page.locator('main img[alt="Merciful End"]')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/hades1\/boons\/merciful-end$/,
  );
  const schemas = await page
    .locator("script[type='application/ld+json']")
    .allTextContents();
  const trail = schemas
    .map((json) => JSON.parse(json))
    .find((schema) => schema["@type"] === "BreadcrumbList");
  expect(trail.itemListElement.at(-1)).toMatchObject({
    name: "Merciful End",
    item: await page.locator('link[rel="canonical"]').getAttribute("href"),
  });
  await page.goto("/hades2/cards");
  await page.locator("details summary").first().click();
  await page.locator('a[href$="/cards/the-moon"]').click();
  await expect(page.locator("h1")).toHaveText("The Moon");
  await expect(page.locator("main")).toContainText(
    "Activate any surrounding card",
  );
  expect((await page.goto("/hades2/cards/not-a-real-card"))?.status()).toBe(
    404,
  );
  await page.close();
});

test("example builds open with the expected Heat and Grasp", async ({
  page,
}) => {
  await seedSpoilers(page);
  await page.goto("/hades1/guides/32-heat");
  await page.getByRole("link", { name: /Preview this 32 Heat/ }).click();
  await expect(page.locator("strong.metric")).toHaveText("32 Heat");
  await expect(page.getByText("Shared preview")).toBeVisible();
  await page.goto("/hades2/guides/10-grasp");
  await page
    .getByRole("link", { name: /Try this 10 Grasp/ })
    .first()
    .click();
  await expect(page.getByLabel("Grasp used")).toHaveAttribute(
    "aria-valuenow",
    "10",
  );
  await expect(page.getByLabel("Grasp used")).toHaveAttribute(
    "aria-valuemax",
    "10",
  );
});

test("navigation updates canonical and shared URLs across references", async ({
  page,
}) => {
  await page.goto("/hades1/guides/merciful-end");
  await page.getByRole("link", { name: "Merciful End", exact: true }).click();
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    "content",
    /\/hades1\/boons\/merciful-end$/,
  );
  await page.getByRole("button", { name: /^Share/ }).click();
  await page.getByRole("button", { name: "Copy link" }).click();
  const canonical = await page
    .locator('link[rel="canonical"]')
    .getAttribute("href");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    canonical,
  );
  await page.getByRole("link", { name: "Ares", exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Ares");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/hades1\/gods\/ares$/,
  );
});
