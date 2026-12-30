import { test, expect } from "@playwright/test";

test("stale and duplicate Hades II saves do not inflate progress", async ({
  page,
}) => {
  await page.goto("/hades2");
  await page.evaluate(() => {
    localStorage.setItem(
      "hades2:unlocked-keepsakes",
      JSON.stringify(["Silver Wheel", "Silver Wheel", "Old item"]),
    );
    localStorage.setItem(
      "hades2:unlocked-incantations",
      JSON.stringify(["Old item"]),
    );
    localStorage.setItem("hades2:unlocked-pets", JSON.stringify(["Old item"]));
    localStorage.setItem(
      "hades2:tool-statuses",
      JSON.stringify({ "Old item": "upgraded" }),
    );
  });
  for (const name of ["keepsakes", "cauldron", "animals", "tools"]) {
    await page.goto("/hades2/" + name);
    await page.waitForLoadState("networkidle");
    const bar = page.getByRole("progressbar", { name: /unlock/i }).first();
    expect
      .soft(await bar.getAttribute("aria-valuenow"), name)
      .toBe(name === "keepsakes" ? "1" : "0");
  }
});

test("Hades II boons without an element appear under None", async ({
  page,
}) => {
  await page.goto("/hades2/boons?q=Cinerary+Circle");
  const boon = page.getByRole("heading", { name: "Cinerary Circle" });
  await expect(boon).toBeVisible();
  await page.getByRole("button", { name: /^Element/ }).click();
  await page.getByText("None", { exact: true }).click();
  await expect(page).toHaveURL(/f=/);
  await expect(boon).toBeVisible();
});

test("a keepsake deep link works even with a stored unlock filter", async ({
  page,
}) => {
  await page.goto("/hades2");
  await page.evaluate(() =>
    localStorage.setItem("hades2:keepsakes-filter", "unlocked"),
  );
  await page.goto("/hades2/keepsakes#keepsake-Silver%20Wheel");
  await page.waitForLoadState("networkidle");
  await expect(
    page.getByRole("heading", { name: "Silver Wheel" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("hades2:keepsakes-filter")),
  ).toBe("unlocked");
  await page.getByRole("button", { name: "Show Unlocked" }).click();
  await expect(page.getByRole("heading", { name: "Silver Wheel" })).toHaveCount(
    0,
  );
});
