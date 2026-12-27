<script lang="ts">
  import { browser } from "$app/env";
  import "./layout.css";
  import "#lib/fonts/roboto.css";
  import robotoLatin from "@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2?url";
  import SeoHead from "#lib/components/SeoHead.svelte";
  import {onMount} from "svelte";
  import { backupLegacy } from "#lib/profiles.ts";
  import { appearance } from "#lib/appearance.svelte.ts";
  onMount(() => {
    void backupLegacy().catch(() =>
      console.warn("Could not back up progress"),
    );
    return appearance.init();
  });
  import Offline from "#lib/components/Offline.svelte";
  import { FAVICON_PATH, HADES1_FAVICON_PATH } from "#lib/seo.ts";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { CARDS_PATH } from "#lib/cards-url.ts";
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();

  let seo = $derived(page.data.seo);

  import type { ResolvedPathname } from "$app/types";
  import { sectionKeys, sections, switchGame } from "#lib/games.ts";
  let first = $derived(page.url.pathname.startsWith("/hades1"));
  let onGame = $derived(first || page.url.pathname.startsWith("/hades2"));
  let activeFavicon = $derived(first ? HADES1_FAVICON_PATH : FAVICON_PATH);
  const firstLinks: { href: ResolvedPathname; label: string; shortLabel: string }[] = [
    { href: resolve("/hades1"), label: "Home", shortLabel: "Home" },
    ...sectionKeys.map((key) => ({
      href: resolve("/hades1/[section]", { section: key }),
      label: sections[key][0],
      shortLabel:
        key === "mirror"
          ? "Mirror"
          : key === "pact"
            ? "Pact"
            : sections[key][0],
    })),
  ];

  type NavLink = {
    href: ResolvedPathname;
    label: string;
    shortLabel?: string;
  };

  const secondLinks: NavLink[] = [
    { href: resolve("/hades2"), label: "Home" },
    {
      href: resolve("/hades2/gods"),
      label: "Gods & Characters",
      shortLabel: "Gods & Chars",
    },
    { href: resolve("/hades2/boons"), label: "Boons" },
    { href: resolve("/hades2/cards"), label: "Arcana Cards", shortLabel: "Cards" },
    { href: resolve("/hades2/weapons"), label: "Weapons" },
    { href: resolve("/hades2/keepsakes"), label: "Keepsakes" },
    { href: resolve("/hades2/curses"), label: "Curses" },
    {
      href: resolve("/hades2/animals"),
      label: "Animal Familiars",
      shortLabel: "Familiars",
    },
    { href: resolve("/hades2/tools"), label: "Gathering Tools", shortLabel: "Tools" },
    { href: resolve("/hades2/cauldron"), label: "The Cauldron", shortLabel: "Cauldron" },
  ];

  function resolveSwitchHref(path: string): ResolvedPathname {
    const target = switchGame(path);
    if (target.startsWith("/hades1/gods?god=")) {
      const god = decodeURIComponent(target.slice("/hades1/gods?god=".length));
      return resolve(`/hades1/[section]?god=${encodeURIComponent(god)}`, {
        section: "gods",
      });
    }
    if (target.startsWith("/hades2/gods/")) {
      const god = target.slice("/hades2/gods/".length);
      return resolve("/hades2/gods/[god]", { god });
    }
    if (target.startsWith("/hades1/")) {
      const section = target.slice("/hades1/".length) as (typeof sectionKeys)[number];
      return resolve("/hades1/[section]", { section });
    }
    switch (target) {
      case "/hades1":
        return resolve("/hades1");
      case "/hades2":
        return resolve("/hades2");
      case "/hades2/gods":
        return resolve("/hades2/gods");
      case "/hades2/boons":
        return resolve("/hades2/boons");
      case "/hades2/weapons":
        return resolve("/hades2/weapons");
      case "/hades2/keepsakes":
        return resolve("/hades2/keepsakes");
      case "/hades2/curses":
        return resolve("/hades2/curses");
      default:
        return resolve("/hades2");
    }
  }

  let navLinks = $derived(first ? firstLinks : onGame ? secondLinks : []);
  let mobileMenuOpen = $state(false);
  let headerEl = $state<HTMLElement | undefined>();

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key === "Escape" && mobileMenuOpen) {
      mobileMenuOpen = false;
    }
  }

  function handleWindowClick(e: MouseEvent) {
    if (mobileMenuOpen && headerEl && !headerEl.contains(e.target as Node)) {
      mobileMenuOpen = false;
    }
  }

  function isActive(href: string): boolean {
    const path = page.url.pathname;
    if (href === "/hades1" || href === "/hades2") return path === href;
    return path === href || path.startsWith(`${href}/`);
  }

  function closeMobileMenu() {
    mobileMenuOpen = false;
  }

  function toggleMobileMenu() {
    mobileMenuOpen = !mobileMenuOpen;
  }

  function handleNavClick(e: MouseEvent, href: string) {
    if (href !== CARDS_PATH || !isActive(CARDS_PATH)) return;

    e.preventDefault();
    void goto(resolve(CARDS_PATH), {
      replace: true,
      reset: false,
      state: { arcanaCardsReset: true },
    });
  }

  $effect(() => {
    if (onGame) {
      try {
        localStorage.setItem("last-game", first ? "/hades1" : "/hades2");
      } catch {
        /* Optional */
      }
    }
    void page.url.pathname;
    mobileMenuOpen = false;
  });

  $effect(() => {
    if (!browser) return;
    const isLight = appearance.mode === "light";
    const themeColor = isLight
      ? first
        ? "#faf4ea"
        : onGame
          ? "#f0f6f0"
          : "#f5f0e6"
      : first
        ? "#0a0709"
        : onGame
          ? "#07110b"
          : "#090c0c";
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    if (meta) meta.content = themeColor;
  });
</script>

<svelte:window onkeydown={handleWindowKeydown} onclick={handleWindowClick} />
{#if seo}
  <SeoHead {...seo} />
{/if}

<svelte:head>
  {#key activeFavicon}
    <link rel="icon" href={activeFavicon} type="image/png" />
  {/key}
  <link
    rel="preload"
    href={robotoLatin}
    as="font"
    type="font/woff2"
    crossorigin="anonymous"
  />
</svelte:head>
<div
  data-theme={first ? "embers" : onGame ? "moon" : "chooser"}
  class="mainContainer bg-[#07110b] min-h-dvh flex flex-col items-center font-sans"
>
  <a
    href="#main-content"
    class="skip-link sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-100 focus:rounded-md focus:border focus:border-[#46f08f]/50 focus:bg-[#153320] focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:uppercase focus:tracking-widest focus:text-[#ccff90] focus:shadow-[0_4px_20px_rgba(0,0,0,0.6)] focus:outline-none"
  >
    Skip to content
  </a>

  <header
    bind:this={headerEl}
    class="siteHeader sticky top-0 z-50 w-full bg-[#0a140d]/95 backdrop-blur-md border-b border-[#1c3623] shadow-[0_4px_20px_rgba(0,0,0,0.4)]"
  >
    <div
      class="headerTop flex items-center justify-between gap-3 px-4 py-2 max-w-300 mx-auto w-full"
    >
      <a
        href={resolve("/?choose")}
        aria-label="Hades Companion"
        class="brand flex items-center gap-2.5 min-w-0 shrink hover:opacity-80 transition-opacity group"
      >
        <div class="relative w-6 h-6 shrink-0">
          <div
            class="brand-glow absolute inset-0 bg-[#46f08f] rounded-full blur-sm opacity-0 group-hover:opacity-40 transition-opacity"
          ></div>
          <img
            src={activeFavicon}
            alt=""
            width="24"
            height="24"
            class="w-full h-full relative z-10 object-contain"
          />
        </div>
        <span
          class="brand-title text-[#ccff90] font-serif tracking-widest uppercase text-sm md:text-base truncate max-w-37.5 sm:max-w-none shadow-black drop-shadow-md"
        >
          Hades <span class="brand-accent text-[#46f08f]">Companion</span>
        </span>
      </a>

      <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <Offline />
        <button
          type="button"
          class="theme-toggle inline-flex items-center justify-center min-w-9 min-h-9 sm:min-w-10 sm:min-h-10 rounded-md border border-[#1c3623] bg-[#0a140d] text-[#dfca9d] hover:opacity-85 transition-colors cursor-pointer"
          aria-label={appearance.mode === "light"
            ? "Switch to dark theme"
            : "Switch to light theme"}
          title={appearance.mode === "light"
            ? "Switch to dark theme"
            : "Switch to light theme"}
          onclick={() => appearance.toggle()}
        >
          <svg
            class="theme-icon-sun w-[18px] h-[18px]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </svg>
          <svg
            class="theme-icon-moon w-[18px] h-[18px]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        </button>
        <a
          aria-label="Player profiles"
          title="Player profiles"
          href={first
            ? resolve("/profiles?game=hades1")
            : onGame
              ? resolve("/profiles?game=hades2")
              : resolve("/profiles")}
          class="profile-link inline-flex items-center justify-center min-w-9 min-h-9 sm:min-w-10 sm:min-h-10 rounded-md text-[#dfca9d] hover:opacity-80 transition-opacity"
        >
         <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2z"/></svg>
        </a>
        {#if onGame}
          <a
            class="switcher"
            href={resolveSwitchHref(
              first &&
                page.url.pathname === "/hades1/gods" &&
                (browser ? page.url.searchParams : new URLSearchParams()).get(
                  "god",
                )
                ? "/hades1/gods/" +
                    (browser
                      ? page.url.searchParams
                      : new URLSearchParams()
                    ).get("god")
                : page.url.pathname,
            )}
          >
            ⇄ {first ? "Hades II" : "Hades"}
          </a>

          <button
            type="button"
            class="menu-btn lg:hidden flex items-center justify-center w-10 h-10 rounded-md border border-[#1c3623] bg-[#0a140d] text-[#8da693] hover:bg-[#153320] hover:text-[#ccff90] hover:border-[#46f08f] transition-all"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav"
            onclick={toggleMobileMenu}
          >
            {#if mobileMenuOpen}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                class="w-4 h-4"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            {:else}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                class="w-4 h-4"
                aria-hidden="true"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            {/if}
          </button>
        {/if}
      </div>
    </div>

    {#if onGame}
      <nav
        class="desktopNav hidden lg:flex flex-wrap xl:flex-nowrap items-center justify-center gap-x-1 gap-y-1 px-3 py-2 border-t border-[#1c3623] w-full max-w-300 mx-auto"
        aria-label="Main navigation"
      >
        {#each navLinks as link (link.href)}
          <a
            href={link.href}
            aria-current={isActive(link.href) ? "page" : undefined}
            onclick={(e) => handleNavClick(e, link.href)}
            class="shrink-0 whitespace-nowrap px-2.5 xl:px-3 py-1.5 text-[0.65rem] xl:text-xs font-mono uppercase tracking-widest transition-colors duration-200 rounded-sm {isActive(
              link.href,
            )
              ? 'text-[#ccff90] bg-[#153320]/60'
              : 'text-[#8da693] hover:text-[#ccff90] hover:bg-[#153320]/30'}"
          >
            <span class="xl:hidden">{link.shortLabel ?? link.label}</span>
            <span class="hidden xl:inline">{link.label}</span>
          </a>
        {/each}
      </nav>

      {#if mobileMenuOpen}
        <nav
          id="mobile-nav"
          class="drawer lg:hidden border-t border-[#1c3623] bg-[#0a140d]/98 px-3 py-3 backdrop-blur-lg shadow-xl max-w-300 mx-auto w-full"
          aria-label="Main navigation"
        >
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {#each navLinks as link (link.href)}
              <a
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                class="drawer-link block px-3 py-2.5 rounded-md text-xs font-mono uppercase tracking-widest transition-all text-center border {isActive(
                  link.href,
                )
                  ? 'bg-[#153320] text-[#ccff90] border-[#46f08f]/30 shadow-[0_0_8px_rgba(70,240,143,0.1)]'
                  : 'border-[#1c3623] text-[#8da693] hover:bg-[#153320]/50 hover:text-[#ccff90]'}"
                onclick={(e) => {
                  handleNavClick(e, link.href);
                  closeMobileMenu();
                }}
              >
                {link.shortLabel ?? link.label}
              </a>
            {/each}
          </div>
        </nav>
      {/if}
    {/if}
  </header>

  <main id="main-content" class="flex flex-1 w-full flex-col items-center">
    {@render children()}
  </main>

  <footer
    class="mt-auto w-full border-t border-[#1c3623] bg-[#0a140d]/80 py-6 text-center text-[0.7rem] text-[#8da693] font-sans"
  >
    <div class="max-w-300 mx-auto px-4 flex flex-col gap-2">
      <p class="m-0">
        Built by <a
          href="https://github.com/Ibrahim-SWE/HadesCompanion"
          target="_blank"
          rel="noopener noreferrer"
          class="text-[#46f08f] hover:text-[#ccff90] transition-colors underline decoration-[#1c3623] underline-offset-4 hover:decoration-[#46f08f]"
        >
          Ibrahim
        </a>
      </p>
      <p class="footer-disclaimer m-0">
        This is an unofficial fan project and is not affiliated with Supergiant
        Games.<br />All artworks are the copyrighted property of Supergiant
        Games.
      </p>
    </div>
  </footer>
</div>
