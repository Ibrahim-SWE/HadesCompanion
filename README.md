# Hades Companion

A companion web app for Hades and Hades II players.

## Features

- Browse gods, boons, weapons, aspects, Hammer upgrades, keepsakes, and curses for both games.
- Hades II: Arcana Card builder, Animal Familiars, Gathering Tools, and the Cauldron.
- Hades: Mirror of Night and Pact of Punishment planners, companions, and shareable escape plans.
- Filterable boons, local profiles, and offline support when installed.

## Development

Use Node 24 and npm. Configure a local catalog before running `npm run build` (see `AGENTS.md`).

Run `npm run catalog -- check-names` to compare English names with both Steam installs. Outside the default macOS library, set `HADES1_CONTENT` and `HADES2_CONTENT` to the games’ Content directories.
