import { hades1Seo } from "#lib/seo.ts";
import { error } from "@sveltejs/kit";
import { sectionKeys, sections, type Section } from "#lib/games.ts";
import { jsonLdForHades1Section, withJsonLd } from "#lib/json-ld.ts";
import type { PageLoad } from "./$types";

export const entries = () => sectionKeys.map((section) => ({ section }));

export const load = (({ params }) => {
  const section = params.section as Section;
  if (!sectionKeys.includes(section)) error(404, "Unknown section");
  const [name] = sections[section];
  const seo = hades1Seo(section);
  return {
    section,
    seo: withJsonLd(
      seo,
      jsonLdForHades1Section(section, name, seo.description, seo.title),
    ),
  };
}) satisfies PageLoad;
