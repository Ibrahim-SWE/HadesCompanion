import { slug, type Game, type Category } from "../../reference.ts";
import { paths } from "./index.ts";

export type Row = { name: string; detail?: string; path?: string };
export type Part = { heading: string; text?: string; rows?: Row[] };
export type Reference = {
  name: string;
  title: string;
  summary: string;
  label: string;
  art?: string;
  action: Row;
  parts: Part[];
};

export function link(
  game: Game,
  category: Category,
  name: string,
  detail?: string,
): Row {
  const path = `/${game}/${category}/${slug(name)}`;
  if (!paths.has(path)) throw new Error("Unknown reference " + path);
  return { name, detail, path };
}

export function find<T extends { name: string }>(values: T[], id: string): T {
  const item = values.find((x) => slug(x.name) === id);
  if (!item) throw new Error("Missing catalog entry " + id);
  return item;
}

export function rich(
  parts: { type: string; value?: string; image_file?: string; name?: string }[],
  value = "",
) {
  return parts
    .map((part) => {
      if (part.type === "effect_values") return " " + value + " ";
      if (part.type !== "image") return part.value;
      const label = (part.image_file ?? part.name ?? "")
        .replace(/(\.webp|_icon)/gi, "")
        .replaceAll("_", " ");
      return " " + (label === "arrow up" ? "↑" : label) + " ";
    })
    .join("")
    .replace(/\s+/g, " ")
    .replace(/ ([.,!])/g, "$1")
    .trim();
}
