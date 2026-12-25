import { error } from "@sveltejs/kit";
import { sectionKeys, sections, type Section } from "#lib/games.ts";
import { jsonLdForHades1Section, withJsonLd } from "#lib/json-ld.ts";
import type { PageLoad } from "./$types";

export const entries = () => sectionKeys.map((section) => ({ section }));

export const load = (({ params }) => {
  const section = params.section as Section;
  if (!sectionKeys.includes(section)) error(404, "Unknown section");
  const [name, description] = sections[section];
  return {
    section,
    seo: withJsonLd(
      {
        title: `${name} | Hades Companion`,
        description,
        canonicalPath: `/hades1/${section}`,
      },
      jsonLdForHades1Section(section, name, description),
    ),
  };
}) satisfies PageLoad;
