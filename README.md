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

## Hades I preview

Pushing to `hades1` updates the [branch preview](https://hades1-hadescompanion-preview.ibrahim-swe.workers.dev/hades1) through Workers Builds. The separate `hadescompanion-preview` Worker runs `npm run build:preview` and `npx cf previews deploy --preview-name hades1 --prebuilt`. It has no database or storage bindings.

The preview uses a pinned catalog. To change it, verify the local release and export it. On the preview trigger only, replace the secret `CATALOG_BR_0`, `CATALOG_BR_1`, … values with consecutive 4,800-character chunks of the base64-encoded Brotli-compressed export. Set `CATALOG_PARTS` to the chunk count and `CATALOG_RELEASE` to the verified release ID. Keep the export and all chunks out of Git. The build restores and validates the release in a fresh local database before generating the site.
