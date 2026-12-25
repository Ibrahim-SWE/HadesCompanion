# Companion development

Use Node 24 and npm. Run `npm ci`, then configure a local catalog before building. Keep credentials, artwork archives, SQLite databases, JSON exports and research inputs out of Git.

- `npm run catalog -- restore` loads a private `.catalog/export.json` as a draft. Restore checks the content digest. Use `npm run catalog -- publish <id>` to select a verified local draft and generate the files the app imports.
- `npm run catalog -- list` lists stored releases and `npm run catalog -- diff <oldId> <newId>` reports added, removed, and changed records.
- To replace one section, add `.catalog/draft/<section>.json` for Hades or `.catalog/draft/hades2-<section>.json` for Hades II. Supply an HTTPS source and an entries object keyed by stable identifiers. `npm run catalog -- import` loads all draft files. Keep existing Arcana order and filter bit positions.
- Validation enforces HTTPS sources, contiguous positions, symmetric boon exclusions and hammer conflicts, no prerequisite/exclusion contradictions, and valid cross-references for both games. Keep spoiler masking in `src/lib/hades1/spoilers.ts`.
- Use public sources only. Cross-check rank values, exclusions and prerequisite groups. Withhold unresolved values. Do not silently reuse a sequel entry for the original game.
- `npm run catalog -- backup` saves a local SQLite copy. `npm run catalog -- export` writes the selected release to the private export. Check the release ID and target environment before remote writes.
- Run `npm test`, `npm run lint`, `npm run check`, `npm run build`, and `npm run test:e2e`. Keep local development disconnected from production. Production publishing requires explicit instruction.
