import { jsonLdForKeepsakesList, withJsonLd } from "#lib/json-ld.ts";
import { PAGE_SEO } from "#lib/seo.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = () => ({
  seo: withJsonLd(PAGE_SEO.keepsakes, jsonLdForKeepsakesList()),
});
