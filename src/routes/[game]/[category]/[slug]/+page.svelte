<script lang="ts">
  import ShareMenu from "#lib/components/ShareMenu.svelte";
  import { absoluteUrl } from "#lib/seo.ts";
  import { resolve } from "$app/paths";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const article = $derived(data.article);
</script>

<article class="reference">
  <nav aria-label="Breadcrumb">
    {#each data.breadcrumbs as crumb, i (crumb.path)}
      {#if i}<span aria-hidden="true">›</span>{/if}
      {#if i === data.breadcrumbs.length - 1}<span aria-current="page">
          {crumb.name}
        </span>
      {:else}<a href={resolve(crumb.path)}>{crumb.name}</a>{/if}
    {/each}
  </nav>
  <header>
    {#if data.picture}
      <div class={["portrait", {boon: data.category === "boons"}]}>
        <enhanced:img
          src={data.picture}
          alt={article.name}
          fetchpriority="high"
          class="w-full h-full object-contain"
        />
      </div>
    {/if}
    <div class="intro">
      <p class="kicker">{article.label}</p>
      <h1>{article.name}</h1>
      <p>{article.summary}</p>
      <div class="actions">
        {#if article.action.path}
          <a class="action" href={resolve(article.action.path)}>
            {article.action.name} →
          </a>
        {/if}
        <ShareMenu
          getShareData={() => ({
            url: absoluteUrl(data.seo.canonicalPath),
            summary: data.seo.title,
          })}
          buttonClass="cursor-pointer rounded border border-edge-strong px-3 py-2"
          menuClass="bg-surface"
          itemClass="text-copy hover:bg-surface-hover"
        />
      </div>
    </div>
  </header>
  {#each article.parts as part, i (i)}
    {#if part.text || part.rows?.length}
      <section>
        <h2>{part.heading}</h2>
        {#if part.text}<p>{part.text}</p>{/if}
        {#if part.rows?.length}
          <ul>
            {#each part.rows as row, j (j)}
              <li>
                {#if row.path}<a href={resolve(row.path)}>
                    {row.name} <span aria-hidden="true">↗</span>
                  </a>
                {:else}<strong>{row.name}</strong>{/if}
                {#if row.detail}<span>{row.detail}</span>{/if}
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    {/if}
  {/each}
</article>

<style>
  .reference {
    width: min(100% - 2rem, 52rem);
    margin: 1rem auto 3rem;
    color: var(--page-ink);
    line-height: 1.55;
    overflow-wrap: anywhere;
  }
  nav {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
    font-size: 0.84rem;
    color: var(--header-muted);
    margin-bottom: 1rem;
  }
  a {
    color: var(--brand);
    text-decoration: underline;
    text-underline-offset: 0.22em;
    text-decoration-thickness: 1px;
  }
  a:hover {
    color: var(--brand-accent);
  }
  header {
    display: flex;
    align-items: center;
    gap: clamp(0.8rem, 3vw, 2rem);
    padding: clamp(1rem, 4vw, 2rem);
    border: 1px solid var(--header-edge);
    border-top: 3px solid var(--brand-accent);
    border-radius: 0.5rem;
    background: linear-gradient(120deg, var(--header-bg), var(--menu-bg));
  }
  .intro {
    flex: 1;
    min-width: 0;
  }
  .portrait {
    flex: 0 0 clamp(4rem, 14vw, 6.75rem);
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    filter: drop-shadow(0 4px 8px #0006);
  }
  .portrait.boon {
    flex-basis: 4rem;
  }
  .kicker {
    color: var(--brand-accent);
    text-transform: uppercase;
    font-size: 0.75rem;
    letter-spacing: 0.14em;
    font-weight: 700;
  }
  h1,
  h2 {
    font-family: var(--font-serif);
    line-height: 1.16;
    color: var(--brand);
    text-wrap: balance;
  }
  h1 {
    font-size: clamp(1.65rem, 5vw, 2.4rem);
    margin: 0.35rem 0 0.6rem;
  }
  h2 {
    font-size: 1.35rem;
    margin: 0 0 0.65rem;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    gap: 0.75rem;
    margin-top: 1rem;
  }
  .action {
    margin-right: auto;
    display: inline-block;
    padding: 0.5rem 0.8rem;
    border: 1px solid var(--menu-edge);
    border-radius: 0.3rem;
    color: var(--nav-highlight);
    background: var(--nav-active);
    font-weight: 700;
    text-decoration: none;
  }
  .action:hover {
    border-color: currentColor;
  }
  section {
    margin-top: 1.75rem;
  }
  section p {
    max-width: 68ch;
  }
  ul {
    list-style: none;
    padding: 0;
    border-top: 1px solid var(--header-edge);
    margin-top: 0.75rem;
  }
  li {
    padding: 0.65rem 0.25rem;
    border-bottom: 1px solid var(--header-edge);
    display: grid;
    grid-template-columns: minmax(10rem, 35%) 1fr;
    gap: 1rem;
    align-items: baseline;
  }
  li a,
  li strong {
    font-weight: 700;
  }
  li a:only-child {
    grid-column: 1/-1;
  }
  li > span {
    font-size: 0.95rem;
  }
  @media (max-width: 540px) {
    .actions {
      gap: 0.5rem;
    }
    .action {
      font-size: 0.86rem;
      padding-inline: 0.55rem;
    }
    header {
      display: block;
    }
    .portrait {
      float: right;
      width: 4rem;
      margin: 0 0 0.5rem 0.65rem;
    }
    li {
      grid-template-columns: 1fr;
      gap: 0.1rem;
    }
  }
</style>
