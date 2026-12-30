<script lang="ts">
  import { serializeJsonLd } from "#lib/json-ld.ts";
  import {
    absoluteUrl,
    sharingCard,
    SITE_NAME,
    type SeoMeta,
  } from "#lib/seo.ts";

  let {
    title,
    description,
    canonicalPath,
    noindex = false,
    jsonLd,
  }: SeoMeta = $props();

  let canonical = $derived(absoluteUrl(canonicalPath));
  let image = $derived(sharingCard(canonicalPath));
  let jsonLdSchemas = $derived(
    jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [],
  );
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={canonical} />
  {#if noindex}
    <meta name="robots" content="noindex" />
  {/if}
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content={SITE_NAME} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={canonical} />
  <meta property="og:image" content={image.url} />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content={image.alt} />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  <meta name="twitter:image" content={image.url} />
  <meta name="twitter:image:alt" content={image.alt} />
  {#each jsonLdSchemas as schema, index (index)}
    <!-- eslint-disable-next-line svelte/no-at-html-tags -- serializeJsonLd escapes "<" to prevent script breakouts -->
    {@html `<script type="application/ld+json">${serializeJsonLd(schema)}</script>`}
  {/each}
</svelte:head>
