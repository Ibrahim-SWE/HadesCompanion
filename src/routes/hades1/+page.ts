import { jsonLdForHades1Home, withJsonLd } from "#lib/json-ld.ts";
import { PAGE_SEO } from "#lib/seo.ts";
export const load = () => ({
  seo: withJsonLd(PAGE_SEO.hades1Home, jsonLdForHades1Home()),
});
