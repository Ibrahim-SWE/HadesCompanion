import { jsonLdForHades1Home, withJsonLd } from "#lib/json-ld.ts";

export const load = () => ({
  seo: withJsonLd(
    {
      title: "Hades Companion | Zagreus",
      description:
        "Prepare an escape with the Mirror, Pact, boons, gifts and Infernal Arms.",
      canonicalPath: "/hades1",
    },
    jsonLdForHades1Home(),
  ),
});
