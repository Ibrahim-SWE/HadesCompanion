import type { Page } from "@playwright/test";

export async function seedSpoilers(
  page: Page,
  value: "hide" | "show" = "hide",
) {
  await page.addInitScript((mode) => {
    try {
      if (localStorage.getItem("spoilers") === null) {
        localStorage.setItem("spoilers", mode);
      }
    } catch {
      /* ignore */
    }
  }, value);
}

export async function setSpoilers(page: Page, show: boolean) {
  const returnUrl = page.url();
  await page.goto("/profiles?game=hades1");
  const toggle = page.getByRole("switch", { name: "Show spoilers" });
  if (show) await toggle.check();
  else await toggle.uncheck();
  await page.goto(returnUrl);
}
