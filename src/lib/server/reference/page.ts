import { categories } from "../../reference.ts";
import { absoluteUrl } from "../../seo.ts";
import { breadcrumbJsonLd } from "../../json-ld.ts";
import { boonPage, godPage } from "./boons.ts";
import { giftPage, weaponPage } from "./equipment.ts";
import { cardPage } from "./cards.ts";
import { guidePage } from "./guides.ts";
import type { Entry } from "./index.ts";
import type { Reference } from "./model.ts";

function content({ game, category, slug }: Entry): Reference {
  switch (category) {
    case "boons":
      return boonPage(game, slug);
    case "gods":
      return godPage(slug);
    case "weapons":
      return weaponPage(game, slug);
    case "cards":
      return cardPage(slug);
    case "keepsakes":
      return giftPage(game, slug);
    case "guides":
      return guidePage(slug);
  }
}

export function referencePage(entry: Entry) {
  const { game, category, slug } = entry;
  const article = content(entry);
  const canonicalPath = `/${game}/${category}/${slug}`;
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: game === "hades1" ? "Hades" : "Hades II", path: "/" + game },
    ...(category === "guides"
      ? []
      : [{ name: categories[category], path: `/${game}/${category}` }]),
    { name: article.name, path: canonicalPath },
  ];
  const description =
    article.summary.length <= 160
      ? article.summary
      : article.summary.slice(0, 157).replace(/\s+\S*$/, "") + "…";
  const title = article.title;
  return {
    article,
    game,
    category,
    breadcrumbs,
    seo: {
      title,
      description,
      canonicalPath,
      jsonLd: [
        breadcrumbJsonLd(breadcrumbs),
        {
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          description,
          url: absoluteUrl(canonicalPath),
        },
      ],
    },
  };
}
