import b from "#lib/data/hades1/boons.json";
import w from "#lib/data/hades1/weapons.json";
import h from "#lib/data/hades1/hammers.json";
import g from "#lib/data/hades1/gods.json";
import k from "#lib/data/hades1/keepsakes.json";
import m from "#lib/data/hades1/mirror.json";
import p from "#lib/data/hades1/pact.json";

function list<T extends { name: string }>(obj: Record<string, T>) {
  return Object.entries(obj).map(([id, value]) => ({ id, ...value }));
}
export type Boon = {
  name: string;
  gods: string[];
  kind: string;
  effect: string;
  stat: string;
  values: string[];
  condition?: string;
  needs: { count: number; options: string[] }[];
  excludes: string[];
};
export const boons = list<Boon>(b);
export const gods = list(g);
export const weapons = list(w);
export const gifts = list(k);
export const hammers = list<{
  name: string;
  weapon: string;
  effect: string;
  requires: string[];
  excludes: string[];
  conflicts: string[];
}>(h);
export const mirror = list(m);
export const pact = list(p);
export const sources = [
  ["Boon stats", "boons"],
  ["Chaos", "chaos-boons"],
  ["Infernal Arms", "infernal-arms"],
  ["Hammers", "hammers"],
  ["Keepsakes", "keepsakes"],
  ["Mirror", "mirror-talents"],
  ["Pact", "pact-of-punishment"],
];
export const reverse = new Map<string, string[]>();
for (const boon of boons)
  for (const group of boon.needs)
    for (const name of group.options) {
      const names = reverse.get(name) ?? [];
      if (!names.includes(boon.name)) names.push(boon.name);
      reverse.set(name, names);
    }
