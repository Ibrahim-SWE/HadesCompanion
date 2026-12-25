import { test, expect } from "@playwright/test";

test("the selector, prerequisite search and planners work together", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.screenshot({ path: "test-results/home.png" });
  await page.getByRole("link", { name: /Zagreus/ }).click();
  await page.getByRole("link", { name: /Boons.*combinations/i }).click();
  await page.getByRole("searchbox").fill("Merciful End");
  await expect(page.locator("article")).toHaveCount(1);
  await page.getByText("Prerequisites", { exact: true }).click();
  await expect(page.getByText("Curse of Agony", { exact: true })).toBeVisible();
  await page.getByText("Add to build", { exact: true }).click();
  await page
    .getByRole("link", { name: "Pact of Punishment", exact: true })
    .click();
  await page.getByRole("button", { name: "32 Heat" }).click();
  await expect(page.locator("strong.metric")).toHaveText("32 Heat");
  await page
    .getByRole("link", { name: "Mirror of Night", exact: true })
    .click();
  await page.getByLabel("Increase Death Defiance").click();
  await expect(page.locator("strong.metric")).toHaveText("30 Darkness");
  await page.getByText("Copy build link").click();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto(url);
  if (url.startsWith("/"))
    await page.screenshot({
      path: "test-results/mobile" + url.replaceAll("/", "-") + ".png",
    });
  await expect(page.getByText("Replace my build")).toBeVisible();
  await expect(page.locator("strong.metric")).toHaveText("30 Darkness");
  await page.getByText("Return to my build").click();
  await page.goto("/hades1/build");
  await expect(page.getByText("Merciful End", { exact: true })).toBeVisible();
  await expect(page.getByText(/Hades · 32 Heat/)).toBeVisible();
  expect(errors).toEqual([]);
});
test("the installed PWA opens both catalogs and deep links without a network", async ({
  page,
  context,
}) => {
  page.on("pageerror", (e) => console.log(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.url(), r.status());
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(page.getByText("Offline ready")).toBeVisible({ timeout: 95000 });
  await context.setOffline(true);
  await page.goto("/hades1/boons?god=Zeus");
  await expect(page.getByRole("combobox", { name: "God" })).toHaveValue("Zeus");
  await page.goto("/hades2/gods/Zeus");
  await expect(page.locator("h1")).toContainText("Zeus");
  await page.goto("/hades2/cards?b=sl");
  await expect(page.locator("h1")).toContainText(/Arcana/i);
});
test("profiles isolate old saves and new progress on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto("/profiles?game=hades2");
  await page.evaluate(() =>
    localStorage.setItem(
      "hades2:unlocked-keepsakes",
      JSON.stringify(["Silver Wheel"]),
    ),
  );
  await page.reload();
  await page.getByLabel("New profile name").fill("Test");
  await page.getByText("Create profile").click();
  await expect(page.locator("h2")).toHaveText("Test");
  await page.getByText("Default", { exact: true }).click();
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
  ]) {
    await page.goto(url);
    if (url.startsWith("/"))
      await page.screenshot({
        path: "test-results/mobile" + url.replaceAll("/", "-") + ".png",
      });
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
});
