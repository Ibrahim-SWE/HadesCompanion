import { test, expect } from "@playwright/test";
import { seedSpoilers } from "./helpers";

test("the installed PWA opens both catalogs and deep links without a network", async ({
  page,
  context,
}) => {
  await seedSpoilers(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(page.getByText("Offline ready")).toBeVisible({ timeout: 95000 });
  await context.setOffline(true);
  await page.goto("/hades1/boons?god=Zeus");
  await expect(page.getByRole("combobox", { name: "God" })).toHaveValue("Zeus");
  await page.goto("/hades2/gods/Zeus");
  await expect(page.locator("h1")).toContainText("Zeus");
  await page.goto("/hades2/cards?b=sl&g=25");
  await expect(page.locator("h1")).toContainText(/Arcana/i);
  await page.goto("/hades2/cards?cards=1,3,11&grasp=25");
  await expect(page.locator("h1")).toContainText(/Arcana/i);
  expect(errors).toEqual([]);
});

test("profiles create, rename, delete, and isolate saves on mobile", async ({
  page,
}) => {
  await seedSpoilers(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto("/profiles?game=hades2");
  await page.evaluate(() =>
    localStorage.setItem(
      "hades2:unlocked-keepsakes",
      JSON.stringify(["Silver Wheel"]),
    ),
  );
  await page.reload();
  const activeHeading = page
    .locator(".tile", { has: page.getByText("Active profile") })
    .locator("h2");
  await page.getByLabel("New profile name").fill("Test");
  await page.getByRole("button", { name: "Create profile" }).click();
  await expect(activeHeading).toHaveText("Test");

  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("Updated profile name").fill("Renamed");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(activeHeading).toHaveText("Renamed");

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(activeHeading).toHaveText("Default");
  expect(
    await page.evaluate(() =>
      localStorage.getItem("hades2:unlocked-keepsakes"),
    ),
  ).toBe('["Silver Wheel"]');

  for (const url of [
    "/",
    "/hades1",
    "/hades1/boons",
    "/hades1/mirror",
    "/hades2",
    "/profiles",
  ]) {
    await page.goto(url);
    await expect(page.locator("h1")).toBeVisible();
    expect
      .soft(
        await page.evaluate(
          () => document.body.scrollWidth <= window.innerWidth,
        ),
        url,
      )
      .toBe(true);
  }
  expect(errors).toEqual([]);
});

test("profile game tabs survive reload and browser history", async ({
  page,
}) => {
  await page.goto("/profiles?game=hades1");
  const second = page.getByRole("button", { name: "Hades II", exact: true });
  await second.click();
  await expect(page).toHaveURL(/game=hades2/);
  await page.reload();
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await page.goBack();
  await expect(second).toHaveAttribute("aria-pressed", "false");
});

test("malformed fragment links leave the catalogs usable", async ({ page }) => {
  await seedSpoilers(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const path of [
    "/hades1/curses#curse-%",
    "/hades2/curses#curse-%",
    "/hades2/keepsakes#keepsake-%",
  ]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expect.soft(page.locator("h1")).toHaveText(/Curses|Keepsakes/);
  }
  expect(errors).toEqual([]);
});

test("players can restore an exported escape plan as a separate profile", async ({
  page,
}) => {
  await seedSpoilers(page);
  await page.goto("/hades1/pact");
  await page.getByRole("button", { name: "16 Heat" }).click();
  await page.getByRole("link", { name: "Profiles & settings" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export progress" }).click();
  const path = await (await download).path();
  await page.getByLabel("Import backup as a new profile").setInputFiles(path);
  await expect(
    page
      .locator(".tile", { has: page.getByText("Active profile") })
      .locator("h2"),
  ).toHaveText("Default (import)");
  await page.goto("/hades1/pact");
  await expect(page.locator("strong.metric")).toHaveText("16 Heat");
});

test("all sitemap pages load in the mobile light theme", async ({ page }) => {
  await seedSpoilers(page);
  const errors: string[] = [];
  page.on("pageerror", (error) =>
    errors.push(page.url() + " " + error.message),
  );
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => new URL(url).pathname,
  );
  expect(paths.length).toBeGreaterThan(20);
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of paths) {
    const response = await page.goto(path);
    expect.soft(response?.status(), path).toBe(200);
    await expect(
      page.getByRole("button", { name: "Switch to dark theme" }),
    ).toBeVisible();
    await expect(page.locator("h1")).toBeVisible();
    const metadata = await page.evaluate(() => ({
      title: document.title,
      description:
        document.querySelector<HTMLMetaElement>('meta[name="description"]')
          ?.content ?? "",
      canonical: document.querySelector<HTMLLinkElement>(
        'link[rel="canonical"]',
      )?.href,
      socialUrl: document.querySelector<HTMLMetaElement>(
        'meta[property="og:url"]',
      )?.content,
    }));
    expect.soft(metadata.title && !titles.has(metadata.title), path).toBe(true);
    expect
      .soft(
        metadata.description && !descriptions.has(metadata.description),
        path,
      )
      .toBe(true);
    expect
      .soft(metadata.canonical, path)
      .toBe(new URL(path, metadata.socialUrl).href);
    expect.soft(metadata.socialUrl, path).toBe(metadata.canonical);
    titles.add(metadata.title);
    descriptions.add(metadata.description);
    expect
      .soft(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path,
      )
      .toBeLessThanOrEqual(375);
  }
  expect(errors).toEqual([]);
});

test("theme follows the game, persists, and syncs across tabs", async ({
  page,
}) => {
  await seedSpoilers(page);
  await page.goto("/hades1/boons");
  const other = await page.context().newPage();
  await other.goto("/hades2/boons");
  const scheme = (tab: Page) => tab.locator("html");
  const bar = (tab: Page) => tab.locator('meta[name="theme-color"]');
  await expect(scheme(page)).toHaveCSS("color-scheme", "dark");
  await expect(bar(other)).toHaveAttribute("content", "#07110b");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(scheme(page)).toHaveCSS("color-scheme", "light");
  await expect(scheme(other)).toHaveCSS("color-scheme", "light");
  await expect(bar(page)).toHaveAttribute("content", "#faf4ea");
  await expect(bar(other)).toHaveAttribute("content", "#f0f6f0");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Switch to dark theme" }),
  ).toBeVisible();
  await other.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(scheme(page)).toHaveCSS("color-scheme", "dark");
  await expect(bar(page)).toHaveAttribute("content", "#0a0709");
  await other.close();
});
