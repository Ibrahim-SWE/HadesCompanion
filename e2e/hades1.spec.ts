import { test, expect } from "@playwright/test";
import { seedSpoilers, setSpoilers } from "./helpers";

test("first open of Hades 1 asks spoiler preference and Profiles & settings controls it globally", async ({
  browser,
}) => {
  // Choosing Keep spoilers hidden on /hades1 persists locally and does not re-prompt
  const ctx1 = await browser.newContext();
  const page1 = await ctx1.newPage();
  await page1.goto("/");
  await expect(page1.getByRole("dialog")).toHaveCount(0);
  await page1.goto("/hades2");
  await expect(page1.getByRole("dialog")).toHaveCount(0);
  await page1.goto("/hades1");
  const prompt1 = page1.getByRole("dialog");
  await expect(prompt1).toBeVisible();
  await prompt1.getByRole("button", { name: "Keep spoilers hidden" }).click();
  await expect(prompt1).toBeHidden();
  expect(await page1.evaluate(() => localStorage.getItem("spoilers"))).toBe(
    "hide",
  );
  await page1.reload();
  await expect(page1.getByRole("dialog")).toHaveCount(0);

  // No spoiler toggle lives on Hades 1 section pages anymore
  for (const route of [
    "/hades1/boons",
    "/hades1/weapons",
    "/hades1/keepsakes",
    "/hades1/build",
  ]) {
    await page1.goto(route);
    await expect(page1.getByRole("dialog")).toHaveCount(0);
    await expect(
      page1.getByLabel("Show spoilers", { exact: true }),
    ).toHaveCount(0);
    await expect(
      page1.getByRole("checkbox", { name: "Show spoilers" }),
    ).toHaveCount(0);
    await expect(
      page1.getByRole("switch", { name: "Show spoilers" }),
    ).toHaveCount(0);
  }

  // Profiles & settings owns the global switch (defaults off)
  await page1.goto("/profiles?game=hades1");
  const sw = page1.getByRole("switch", { name: "Show spoilers" });
  await expect(sw).not.toBeChecked();
  await sw.check();
  await expect(sw).toBeChecked();
  expect(await page1.evaluate(() => localStorage.getItem("spoilers"))).toBe(
    "show",
  );
  await page1.getByRole("button", { name: "Hades II" }).click();
  await expect(sw).toBeChecked();
  await page1.goto("/hades1/boons?q=Smoldering%20Air");
  await expect(page1.getByRole("searchbox")).toHaveValue("Smoldering Air");
  await page1.getByText("Incompatible with", { exact: true }).click();
  await expect(page1.getByText("Sigil of the Dead")).toBeVisible();
  await ctx1.close();

  // Deep link to /hades1/boons prompts and Show spoilers saves globally
  const ctx2 = await browser.newContext();
  const page2 = await ctx2.newPage();
  await page2.goto("/hades1/boons?q=Smoldering%20Air");
  const prompt2 = page2.getByRole("dialog");
  await expect(prompt2).toBeVisible();
  await prompt2.getByRole("button", { name: "Show spoilers" }).click();
  await expect(prompt2).toBeHidden();
  expect(await page2.evaluate(() => localStorage.getItem("spoilers"))).toBe(
    "show",
  );
  await page2.getByText("Incompatible with", { exact: true }).click();
  await expect(page2.getByText("Sigil of the Dead")).toBeVisible();
  await ctx2.close();

  // Dismissing with Escape saves default disabled ("hide")
  const ctx3 = await browser.newContext();
  const page3 = await ctx3.newPage();
  await page3.goto("/hades1");
  await expect(page3.getByRole("dialog")).toBeVisible();
  await page3.keyboard.press("Escape");
  await expect(page3.getByRole("dialog")).toBeHidden();
  await expect
    .poll(() => page3.evaluate(() => localStorage.getItem("spoilers")))
    .toBe("hide");
  await page3.reload();
  await expect(page3.getByRole("dialog")).toHaveCount(0);
  await ctx3.close();
});

test("the selector, prerequisite search and planners work together", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("link", { name: /Zagreus/ }).click();
  await page.getByRole("button", { name: "Keep spoilers hidden" }).click();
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
  await seedSpoilers(page);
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
  const arthur = page.getByRole("button", {
    name: "Toggle unlock for Aspect of Arthur",
  });
  await page
    .locator("article")
    .filter({ has: arthur })
    .click({ position: { x: 10, y: 10 } });
  await expect(arthur).toHaveAttribute("aria-pressed", "true");
  await arthur.press("Space");
  await expect(arthur).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Hide" }).click();
  await expect(page.getByText("Aspect of Arthur")).toBeHidden();

  // Spoilers mask Sigil of the Dead and Flare boons
  await page.goto("/hades1/boons?q=Smoldering%20Air");
  await expect(page.getByRole("searchbox")).toHaveValue("Smoldering Air");
  await page.getByText("Incompatible with", { exact: true }).click();
  await expect(page.getByText("Hidden keepsake")).toBeVisible();
  await expect(page.getByText("Sigil of the Dead")).toBeHidden();
  await setSpoilers(page, true);
  await expect(page.getByRole("searchbox")).toHaveValue("Smoldering Air");
  await page.getByText("Incompatible with", { exact: true }).click();
  await expect(page.getByText("Sigil of the Dead")).toBeVisible();
  await setSpoilers(page, false);
  await expect(page.getByRole("searchbox")).toHaveValue("Smoldering Air");
  await page.getByText("Incompatible with", { exact: true }).click();
  await expect(page.getByText("Sigil of the Dead")).toBeHidden();

  // Keepsakes individual reveal/re-hide, filter, and reset confirmation
  await page.goto("/hades1/keepsakes");
  await page.getByRole("button", { name: "Reveal keepsake" }).first().click();
  await expect(
    page.getByRole("button", { name: "Hide" }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Hide" }).first().click();
  await page
    .getByRole("button", { name: /^Toggle unlock for/ })
    .first()
    .click();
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

test("filtered unlocks survive switching gifts and reloading", async ({
  page,
}) => {
  await seedSpoilers(page);
  await page.goto("/hades1/keepsakes");
  const firstCard = page
    .getByRole("button", { name: /^Toggle unlock for/ })
    .first();
  await firstCard.click();
  await page.getByRole("searchbox").fill("Lucky Tooth");
  await page
    .getByRole("button", { name: /^Toggle unlock for/ })
    .first()
    .click();
  await page.goto("/hades1/companions");
  await setSpoilers(page, true);
  await page
    .getByRole("button", { name: /^Toggle unlock for/ })
    .first()
    .click();
  await page.goto("/hades1/keepsakes");
  await expect(page.getByText(/2 \/ \d+ unlocked/)).toBeVisible();
  await page.getByRole("button", { name: "Unlocked", exact: true }).click();
  await firstCard.click();
  await expect(page.locator("article")).toHaveCount(1);
  await page.reload();
  await expect(page.getByText(/1 \/ \d+ unlocked/)).toBeVisible();
  await page.goto("/hades1/companions");
  await expect(
    page.getByRole("button", { name: /^Toggle unlock for/ }).first(),
  ).toHaveAttribute("aria-pressed", "true");
});

test("aspect changes respect casts and hidden upgrades stay discoverable", async ({
  page,
}) => {
  await seedSpoilers(page);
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
  await setSpoilers(page, true);
  await expect(
    page.getByRole("button", { name: "Remove Phalanx Shot first" }),
  ).toBeDisabled();
  await page.goto("/hades1/hammers?weapon=stygius&aspect=bogus");
  await expect(
    page.getByText("Greater Consecration", { exact: true }),
  ).toBeVisible();
  await setSpoilers(page, false);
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
  await seedSpoilers(page);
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
  await seedSpoilers(page);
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
  await seedSpoilers(page);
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
  await expect(page.getByRole("button", { name: /^Cast:/ })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Type" }).selectOption("Cast");
  await expect(page.getByRole("heading", { name: "Holy Shield" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("heading", { name: "Trippy Flare" }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("Trippy Flare");
  const flare = page.locator("article").filter({ hasText: "Trippy Flare" });
  await flare.getByText("Prerequisites").click();
  await expect(flare).toContainText("Aspect of Hera");
  await expect(flare).not.toContainText("Beowulf");
  await expect(page).toHaveURL(/q=Trippy/);
  await setSpoilers(page, true);
  await expect(page.getByRole("searchbox")).toHaveValue("Trippy Flare");
  await flare.getByText("Prerequisites").click();
  await expect(flare).toContainText("Aspect of Beowulf");
  await page.goto("/hades2/cards");
  await expect(page.getByText("O·Points", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Judgment\b/ })).toBeVisible();
});

test("hidden casts stay masked in the build and shared text", async ({
  page,
}) => {
  await seedSpoilers(page, "show");
  await page.goto("/hades1/boons?q=Phalanx%20Flare");
  await page
    .locator("article")
    .filter({
      has: page.getByRole("heading", { name: "Phalanx Flare", exact: true }),
    })
    .getByRole("button", { name: "Add Phalanx Flare to build" })
    .click();
  await setSpoilers(page, false);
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
  await seedSpoilers(page);
  await page.goto("/hades1");
  await page.evaluate(() => localStorage.setItem("hades1:plan", "1.damaged"));
  await page.goto("/hades1/keepsakes");
  await expect(page.getByText(/saved build could not be read/)).toBeVisible();
  await page
    .getByRole("button", { name: /^Toggle unlock for/ })
    .first()
    .click();
  await page.goto("/hades1/build");
  expect(await page.evaluate(() => localStorage.getItem("hades1:plan"))).toBe(
    "1.damaged",
  );
  await page.getByRole("button", { name: "Reset build" }).click();
  await page.getByRole("button", { name: "Confirm reset" }).click();
  await page.goto("/hades1/keepsakes");
  await expect(page.getByText(/saved build could not be read/)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^Toggle unlock for/ }).first(),
  ).toHaveAttribute("aria-pressed", "true");
});

test("filtering a shared build keeps the preview isolated from my save", async ({
  page,
}) => {
  await seedSpoilers(page);
  await page.goto("/hades1/pact");
  await page.getByRole("button", { name: "8 Heat" }).click();
  await page.getByText("Copy build link").click();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto(url.replace("/pact?", "/boons?"));
  await expect(page.getByText("Shared preview")).toBeVisible();
  await page.getByRole("searchbox").fill("Merciful End");
  await expect(page).toHaveURL(/q=Merciful/);
  await expect(page.getByText("Shared preview")).toBeVisible();
  await page.getByRole("button", { name: "Add Merciful End to build" }).click();
  await page.getByRole("link", { name: /Build ·/ }).click();
  await expect(page.getByText(/Hades · 8 Heat/)).toBeVisible();
  await page.getByText("Return to my build").click();
  await expect(page.getByText(/Merciful End/)).toHaveCount(0);
});

test("reset confirmations and searches stay in their original section", async ({
  page,
}) => {
  await seedSpoilers(page);
  await page.goto("/hades1/pact");
  await page.getByRole("button", { name: "Reset Pact" }).click();
  await page
    .getByRole("link", { name: "Mirror of Night", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Reset Mirror" }),
  ).toBeVisible();
  await page.goto("/hades1/keepsakes");
  await page.getByRole("searchbox").fill("Lucky Tooth");
  await page.getByRole("link", { name: "Companions", exact: true }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("");
});

test("Hades I keeps Duo and Legendary on toggles and lists curses without a readiness verdict", async ({
  page,
}) => {
  await seedSpoilers(page);
  await page.goto("/hades1/boons");
  const type = page.getByRole("combobox", { name: "Type" });
  await expect(type.locator("option")).toHaveText([
    "All types",
    "Attack",
    "Call",
    "Cast",
    "Dash",
    "Special",
  ]);
  await expect(page.getByRole("button", { name: /^Legendary:/ })).toBeVisible();
  const duo = page.getByRole("button", { name: /^Duo:/ });
  await duo.click();
  await expect(duo).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Add Low Tolerance to build" })
    .click();
  await page.getByRole("link", { name: /Build ·/ }).click();
  await expect(
    page.getByRole("link", { name: "Weak", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Hangover", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Privileged Status ready/)).toHaveCount(0);
  await page.goto("/hades1/mirror");
  await page.getByLabel("Increase Privileged Status").click();
  await page.goto("/hades1/build");
  await page.getByRole("button", { name: "Remove Low Tolerance" }).click();
  await expect(page.getByText(/curses for Privileged Status/)).toHaveCount(0);
});

test("Hades I leaves default boons unlabelled on cards, builds and previews", async ({
  page,
}) => {
  await seedSpoilers(page);
  await page.goto("/hades1/boons");
  const other = page.getByText("Other", { exact: true });
  await expect(other).toHaveCount(0);
  const shield = page.locator("article").filter({ hasText: "Holy Shield" });
  await expect(shield.getByText("Revenge Damage")).toBeVisible();
  await page.getByRole("button", { name: "Add Holy Shield to build" }).click();
  await page.getByRole("link", { name: /Build ·/ }).click();
  await expect(
    page.getByRole("button", { name: "Remove Holy Shield", exact: true }),
  ).toBeVisible();
  await page.getByText("Holy Shield", { exact: true }).hover();
  await expect(page.getByRole("tooltip")).toContainText("Holy Shield");
  await expect(other).toHaveCount(0);
  await page.goto("/hades1/curses");
  await expect(other).toHaveCount(0);
});

test("Call filtering keeps the gutter and card position stable in both themes", async ({
  page,
}) => {
  await seedSpoilers(page);
  await page.setViewportSize({ width: 1440, height: 1440 });
  await page.goto("/hades1/boons");
  const menu = page.getByRole("combobox", { name: "Type" });
  const root = page.locator("html");
  const measure = () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      return {
        scrolls: document.documentElement.scrollHeight > innerHeight,
        width: document.body.getBoundingClientRect().width,
        left: document.querySelector("article")?.getBoundingClientRect().left,
      };
    });
  await expect(root).toHaveCSS("scrollbar-gutter", "stable");
  await expect(root).toHaveCSS("scrollbar-width", "thin");
  for (const mode of ["dark", "light"]) {
    if (mode === "light")
      await page.getByRole("button", { name: "Switch to light theme" }).click();
    await expect(root).toHaveCSS("color-scheme", mode);
    const before = await measure();
    expect(before.scrolls).toBe(true);
    await menu.selectOption("Call");
    await expect.poll(measure).toEqual({ ...before, scrolls: false });
    await menu.selectOption("");
    await expect.poll(measure).toEqual(before);
  }
});
