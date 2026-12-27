import { test, expect } from "@playwright/test";

test("the selector, prerequisite search and planners work together", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("link", { name: /Zagreus/ }).click();
  await page.getByRole("link", { name: /Boons.*combinations/i }).click();
  await page.getByRole("searchbox").fill("Merciful End");
  await expect(page.locator("article")).toHaveCount(1);
  await page.getByText("Prerequisites", { exact: true }).click();
  await expect(page.getByText("Curse of Agony", { exact: true })).toBeVisible();
  await page.getByText("Curse of Agony", { exact: true }).hover();
  await expect(page.getByRole("tooltip")).toContainText("Curse of Agony");
  await page.getByRole("button", { name: "Add Merciful End to build" }).click();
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
  expect(url).toContain("/hades1/mirror?build=");
  await page.goto(url);
  await expect(page.getByText("Replace my build")).toBeVisible();
  await expect(page.locator("strong.metric")).toHaveText("30 Darkness");
  await page.getByText("Return to my build").click();
  await page.goto("/hades1/build");
  await expect(page.getByText(/Merciful End/)).toBeVisible();
  await expect(page.getByText(/Hades · 32 Heat/)).toBeVisible();

  // Trigger Save image download
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Save image" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("escape-plan.png");

  // Invalid build link shows notice and clears when returning
  await page.goto("/hades1/build?build=bad");
  await expect(page.getByText(/Invalid build link/)).toBeVisible();
  await page.getByRole("button", { name: "Return to my build" }).click();
  await expect(page.getByText(/Invalid build link/)).toBeHidden();
  expect(errors).toEqual([]);
});

test("spoilers, weapon filter mode, Routine Inspection, and Pact reset behave cleanly", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // Staying on /hades1/weapons when selecting a weapon
  await page.goto("/hades1/weapons");
  await page.getByRole("button", { name: "Stygian Blade" }).click();
  await expect(page).toHaveURL(/\/hades1\/weapons\?weapon=stygius/);
  await expect(
    page.getByRole("button", { name: "Reveal hidden aspect" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reveal hidden aspect" }).click();
  await expect(page.getByText("Aspect of Arthur")).toBeVisible();
  // Whole-card click unlocks the aspect
  const arthurCard = page
    .locator("article")
    .filter({ hasText: "Aspect of Arthur" });
  await arthurCard.getByRole("heading", { name: "Aspect of Arthur" }).click();
  await expect(arthurCard).toHaveAttribute("aria-pressed", "true");
  await arthurCard.getByRole("heading", { name: "Aspect of Arthur" }).click();
  await expect(arthurCard).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Hide" }).click();
  await expect(page.getByText("Aspect of Arthur")).toBeHidden();

  // Spoilers mask Sigil of the Dead and Flare boons
  await page.goto("/hades1/boons?q=Smoldering%20Air");
  await expect(page.getByRole("searchbox")).toHaveValue("Smoldering Air");
  await page.getByText("Incompatible with", { exact: true }).click();
  await expect(page.getByText("Hidden keepsake")).toBeVisible();
  await expect(page.getByText("Sigil of the Dead")).toBeHidden();
  await page.getByLabel("Show spoilers").check();
  await expect(page.getByText("Sigil of the Dead")).toBeVisible();
  await page.getByLabel("Show spoilers").uncheck();
  await expect(page.getByText("Sigil of the Dead")).toBeHidden();

  // Keepsakes individual reveal/re-hide, filter, and reset confirmation
  await page.goto("/hades1/keepsakes");
  await page.getByRole("button", { name: "Reveal keepsake" }).first().click();
  await expect(
    page.getByRole("button", { name: "Hide" }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Hide" }).first().click();
  await page.locator("article[role='button']").first().click();
  await expect(page.getByText(/1 \/ \d+ unlocked/)).toBeVisible();
  await page.getByRole("button", { name: "Unlocked", exact: true }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Reset unlocked" }).click();
  await page.getByRole("button", { name: "Confirm reset" }).click();
  await expect(page.getByText(/0 \/ \d+ unlocked/)).toBeVisible();

  // Routine Inspection disables bottom Mirror rows and Pact reset confirms
  await page.goto("/hades1/pact");
  await page.getByLabel("Increase Routine Inspection").click();
  await expect(page.locator("strong.metric")).toHaveText("2 Heat");
  await page.goto("/hades1/mirror");
  await expect(
    page.getByText("Disabled by Routine Inspection").first(),
  ).toBeVisible();
  await expect(page.getByLabel("Increase Fated Authority")).toBeDisabled();
  await page.goto("/hades1/pact");
  await page.getByRole("button", { name: "Reset Pact" }).click();
  await page.getByRole("button", { name: "Confirm reset" }).click();
  await expect(page.locator("strong.metric")).toHaveText("0 Heat");
  expect(errors).toEqual([]);
});

test("the installed PWA opens both catalogs and deep links without a network", async ({
  page,
  context,
}) => {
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
  await page.getByLabel("New profile name").fill("Test");
  await page.getByRole("button", { name: "Create profile" }).click();
  await expect(page.locator("h2")).toHaveText("Test");

  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("Updated profile name").fill("Renamed");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.locator("h2")).toHaveText("Renamed");

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.locator("h2")).toHaveText("Default");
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

test("filtered unlocks survive switching gifts and reloading", async ({
  page,
}) => {
  await page.goto("/hades1/keepsakes");
  const firstCard = page.locator("article[role='button']").first();
  await firstCard.locator("h2").click();
  await page.getByRole("searchbox").fill("Lucky Tooth");
  await page.locator("article[role='button']").first().locator("h2").click();
  await page.goto("/hades1/companions");
  await page.getByLabel("Show spoilers").check();
  await page.locator("article[role='button']").first().locator("h2").click();
  await page.goto("/hades1/keepsakes");
  await expect(page.getByText(/2 \/ \d+ unlocked/)).toBeVisible();
  await page.getByRole("button", { name: "Unlocked", exact: true }).click();
  await firstCard.locator("h2").click();
  await expect(page.locator("article")).toHaveCount(1);
  await page.reload();
  await expect(page.getByText(/1 \/ \d+ unlocked/)).toBeVisible();
  await page.goto("/hades1/companions");
  await expect(page.locator("article[role='button']").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("aspect changes respect casts and hidden upgrades stay discoverable", async ({
  page,
}) => {
  await page.goto("/hades1/boons?q=Phalanx%20Shot");
  await expect(page.getByRole("searchbox")).toHaveValue("Phalanx Shot");
  await page
    .locator("article")
    .filter({
      has: page.getByRole("heading", { name: "Phalanx Shot", exact: true }),
    })
    .getByRole("button", { name: "Add Phalanx Shot to build" })
    .click();
  await page.goto("/hades1/weapons?weapon=aegis");
  await page.getByLabel("Show spoilers").check();
  await expect(
    page.getByRole("button", { name: "Remove Phalanx Shot first" }),
  ).toBeDisabled();
  await page.goto("/hades1/hammers?weapon=stygius&aspect=bogus");
  await expect(
    page.getByText("Greater Consecration", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Show spoilers").uncheck();
  await page.getByRole("button", { name: "Reveal hidden upgrade" }).click();
  await page
    .locator("article")
    .filter({ hasText: "Greater Consecration" })
    .getByRole("button", { name: "Add to build" })
    .click();
  await page.goto("/hades1/build");
  await expect(page.getByText(/Phalanx Shot/)).toBeVisible();
  await expect(page.getByText(/Hidden aspect upgrade/)).toBeVisible();
  await expect(page.getByText(/Greater Consecration|Arthur/)).toHaveCount(0);
});

test("shared edits and clipboard fallback preserve the original build", async ({
  page,
}) => {
  await page.goto("/hades1/pact");
  await page.getByRole("button", { name: "8 Heat" }).click();
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.getByText("Copy build link").click();
  const url = await page
    .getByRole("textbox", { name: "Build link" })
    .inputValue();
  await page.goto(url);
  await page.getByRole("button", { name: "16 Heat" }).click();
  await page.getByRole("link", { name: /Build ·/ }).click();
  await expect(page.getByText("Shared preview")).toBeVisible();
  await expect(page.getByText(/Hades · 16 Heat/)).toBeVisible();
  await page.getByText("Return to my build").click();
  await expect(page.getByText(/Hades · 8 Heat/)).toBeVisible();
});

test("build goals update as prerequisite choices change on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/hades1/boons?q=Merciful%20End");
  await expect(page.getByRole("searchbox")).toHaveValue("Merciful End");
  await page.getByRole("button", { name: "Add Merciful End to build" }).click();
  await page.getByRole("link", { name: /Build ·/ }).click();
  await page.getByRole("button", { name: "+ Curse of Agony" }).click();
  await expect(
    page.getByRole("button", { name: /Divine Strike .*conflicts/ }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "+ Divine Flourish" }).click();
  await expect(page.getByText("All prerequisite groups planned")).toBeVisible();
  await page.reload();
  await expect(page.getByText("All prerequisite groups planned")).toBeVisible();
  await page.getByRole("button", { name: "Remove Curse of Agony" }).click();
  await expect(
    page.getByRole("button", { name: "+ Curse of Agony" }),
  ).toBeEnabled();
  await expect(page.getByText("All prerequisite groups planned")).toHaveCount(
    0,
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test("roll ranges, shared casts and Arcana titles match the catalog", async ({
  page,
}) => {
  await page.goto("/hades1/boons?q=Divine%20Strike");
  await expect(page.getByRole("searchbox")).toHaveValue("Divine Strike");
  await expect(page.getByText(/52–60%/)).toBeVisible();
  // Tri-state Legendary filter cycles: any -> included -> excluded -> any using ?f=
  await page.goto("/hades1/boons");
  const legBtn = page.getByRole("button", { name: /^Legendary:/ });
  await expect(legBtn).toHaveAttribute("aria-pressed", "false");
  await legBtn.click();
  await expect(legBtn).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/hades1\/boons\?f=[0-9a-z]+/);
  await legBtn.click();
  await expect(legBtn).toHaveAttribute("aria-pressed", "mixed");
  await expect(page).toHaveURL(/\/hades1\/boons\?f=[0-9a-z]+/);
  await legBtn.click();
  await expect(legBtn).toHaveAttribute("aria-pressed", "false");
  await expect(page).toHaveURL(/\/hades1\/boons$/);
  await expect(
    page.getByRole("combobox", { name: "Cast variant" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Cast:/ })).toBeVisible();
  await page.getByRole("searchbox").fill("Trippy Flare");
  const flare = page.locator("article").filter({ hasText: "Trippy Flare" });
  await flare.getByText("Prerequisites").click();
  await expect(flare).toContainText("Aspect of Hera");
  await expect(flare).not.toContainText("Beowulf");
  await page.getByLabel("Show spoilers").check();
  await expect(flare).toContainText("Aspect of Beowulf");
  await page.goto("/hades2/cards");
  await expect(page.getByText("O·Points", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Judgment\b/ })).toBeVisible();
});

test("hidden casts stay masked in the build and shared text", async ({
  page,
}) => {
  await page.goto("/hades1/boons?q=Phalanx%20Flare");
  await page.getByLabel("Show spoilers").check();
  await page
    .locator("article")
    .filter({
      has: page.getByRole("heading", { name: "Phalanx Flare", exact: true }),
    })
    .getByRole("button", { name: "Add Phalanx Flare to build" })
    .click();
  await page.getByLabel("Show spoilers").uncheck();
  await page.getByRole("link", { name: /Build ·/ }).click();
  await expect(
    page.getByRole("heading", { name: "Hidden boon" }),
  ).toBeVisible();
  await page.getByText("Copy summary").click();
  await expect(page.getByText("Summary copied to clipboard.")).toBeVisible();
  const summary = await page.evaluate(() => navigator.clipboard.readText());
  expect(summary).toContain("Boon: Hidden boon");
  expect(summary).not.toMatch(/Flare|Beowulf/);
});

test("a damaged build stays untouched until reset and does not block unlocks", async ({
  page,
}) => {
  await page.goto("/hades1");
  await page.evaluate(() => localStorage.setItem("hades1:plan", "1.damaged"));
  await page.goto("/hades1/keepsakes");
  await expect(page.getByText(/saved build could not be read/)).toBeVisible();
  await page.locator("article[role='button']").first().locator("h2").click();
  await page.goto("/hades1/build");
  expect(await page.evaluate(() => localStorage.getItem("hades1:plan"))).toBe(
    "1.damaged",
  );
  await page.getByRole("button", { name: "Reset build" }).click();
  await page.getByRole("button", { name: "Confirm reset" }).click();
  await page.goto("/hades1/keepsakes");
  await expect(page.getByText(/saved build could not be read/)).toHaveCount(0);
  await expect(page.locator("article[role='button']").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
