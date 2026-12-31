import { loadHades1Asset } from "#lib/assets/hades1Assets.ts";
import { loadHades1BoonImage } from "#lib/assets/hades1BoonImages.ts";
import { loadBoonImage } from "#lib/assets/boonImages.ts";
import { loadWeaponImage } from "#lib/assets/weaponImages.ts";
import { loadCardImage } from "#lib/assets/cardImages.ts";
import { loadKeepsakeImage } from "#lib/assets/keepsakeImages.ts";

import { error } from "@sveltejs/kit";
import { paths, entries as allEntries } from "#lib/server/reference/index.ts";
import { referencePage } from "#lib/server/reference/page.ts";
import type { EntryGenerator, PageServerLoad } from "./$types";
export const entries: EntryGenerator = () => allEntries;
export const load: PageServerLoad = async ({ params }) => {
  const entry = paths.get(`/${params.game}/${params.category}/${params.slug}`);
  if (!entry) error(404, "Unknown guide");
  const data = referencePage(entry);
  const picture = await art(data);
  if (data.article.art && !picture)
    throw new Error("Missing image for " + data.seo.canonicalPath);
  return { ...data, picture };
};
function art(data: ReturnType<typeof referencePage>) {
  const { game, category } = data;
  const id = data.article.art;
  if (category === "guides" || !id) return Promise.resolve(null);
  if (category === "boons")
    return game === "hades1"
      ? loadHades1BoonImage(id)
      : loadBoonImage("/src/lib/assets/boons/" + id);
  if (category === "cards") return loadCardImage(id);
  if (game === "hades1") return loadHades1Asset(category, id);
  return category === "weapons" ? loadWeaponImage(id) : loadKeepsakeImage(id);
}
