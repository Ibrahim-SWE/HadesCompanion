export const sections = {
  gods: ["Gods", "Compare curses, blessings and keepsakes."],
  boons: ["Boons", "Find prerequisites, conflicts and Duo combinations."],
  weapons: ["Infernal Arms", "Compare aspects and Titan Blood costs."],
  hammers: ["Hammers", "Check upgrades for your weapon and aspect."],
  keepsakes: ["Keepsakes", "Choose a gift to equip for your next escape."],
  companions: ["Companions", "Compare summons and Ambrosia upgrades."],
  curses: ["Curses", "See what each Olympian’s status curse does."],
  mirror: ["Mirror of Night", "Plan talents and calculate Darkness costs."],
  pact: ["Pact of Punishment", "Set conditions for a target Heat level."],
  build: ["Build", "Collect and share your loadout."],
} as const;
export type Section = keyof typeof sections;
export const sectionKeys = Object.keys(sections) as Section[];

export function switchGame(path: string) {
  const [, game, section, id] = path.split("/");
  const next = game === "hades1" ? "/hades2" : "/hades1";
  const god = [
    "Aphrodite",
    "Ares",
    "Artemis",
    "Athena",
    "Chaos",
    "Demeter",
    "Dionysus",
    "Hermes",
    "Poseidon",
    "Zeus",
  ].find((name) => name.toLowerCase() === id?.toLowerCase());
  if (section === "gods" && god) {
    return next === "/hades2"
      ? next + "/gods/" + god
      : next + "/gods?god=" + god;
  }
  return ["gods", "boons", "weapons", "keepsakes", "curses"].includes(section)
    ? next + "/" + section
    : next;
}
