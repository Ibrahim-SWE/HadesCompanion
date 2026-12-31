import { error } from "@sveltejs/kit";
import godsData from "#lib/data/gods.json";
import { jsonLdForGod, withJsonLd } from "#lib/json-ld.ts";
import { godPageSeo } from "#lib/seo.ts";
import type { GodDetails } from "#lib/types/hades2.ts";
import type { EntryGenerator, PageLoad } from "./$types";

export const entries: EntryGenerator = () =>
  Object.keys(godsData).map((god) => ({ god }));

export const load: PageLoad = ({ params }) => {
  const godName = params.god;

  if (!Object.hasOwn(godsData, godName)) {
    error(404, "Lost in the Underworld");
  }

  const godData = (godsData as Record<string, GodDetails>)[godName];

  return {
    godName,
    seo: withJsonLd(
      godPageSeo(godName, godData.description),
      jsonLdForGod(godName, godData.description),
    ),
  };
};
