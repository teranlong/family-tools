# family-tools: what our assistants learn

Skills and the connector address, released on their own. The servers, apps and sign-in live in `teranlong/infrastructure` (private);
this repo never runs anything. `README.md` is the home for install, updates and where it works.

- Change sources only (`plugins/`, `data/`), run `node scripts/check.mjs`, pull request, merge. **Never edit** `catalog.json`, `site/`,
  a version number or `*.release.json`: the release workflow on `main` writes them.
- Views read `catalog.json` only. A new fact goes into a source file and `scripts/catalog.mjs` first, then into a view.
- A new app or skill: `data/apps.json` says which app each tool and skill belongs to; the check fails if one has none.
- Tools changed on the server? `node scripts/sync-tools.mjs`, then fix any skill the check names.
- **The one link to infrastructure** is the connector's address (`plugins/family-tools/.mcp.json`) and its tool names. A tool renamed
  there can break a skill here: check the skills that name it, in the same sitting.
## This repo is public
Never add an email address, a person's name other than "Teran", or anything personal. Commit with the GitHub no-reply address;
never use GitHub's merge button or
`gh pr merge`, which record the account's own email. Once the checks pass, fast-forward instead:
`git fetch && git rebase origin/main`, then `git push origin HEAD:main` (the pull request closes itself).

## The durable pattern

**Why:** to stay free to change what is behind the scenes without interrupting anyone or setting up their phones again.
People connect once. Everything behind that connection may change.

**Permanent** (in `data/contract.json`; the check refuses a change): the marketplace name, plugin names, each connector's id and
address, and tool names. Changing one costs every user a setup step or breaks their permissions.
**Free to change:** what runs behind an address and where, skills and their wording, new tools, pages, generated folders.

1. **One front door.** One marketplace, one core plugin, one connector (`Family tools`). Only one plugin bundles a connector.
2. **Every address a person saves or an app remembers is ours and names a role** (`tools.<our domain>`): connectors, apps, the
   setup page, sign-in and vendor callbacks. Never a host, a tailnet, a product or a free hosting name, so we can repoint it
   without anyone noticing. The connector is `tools.teranlong.com` and the setup page `setup.teranlong.com`.
3. **A new feature is a module in that connector**, not a new connector: its tools, a skill if needed, an entry in `data/apps.json`.
   A third-party app (openGym) goes behind it too, linked once per person, like Kroger.
4. **Optional means per person, on the server:** unlinked features stay out of the way. No extra install.
5. **Tool names** are stable. New ones start with the feature (`gym_log_workout`). Retire one only by listing it under `retired`.
6. **Keep old names working.** Add the new thing, move people, then retire the old.
7. **One source, generated views:** the site and the Drive folder are built from this repo; never edit their output.

### Splitting later
- **A second plugin** (skills only, using the same connector) is cheap: only people who want it install it. A skill that moves
  there disappears for everyone else.
- **A second connector** is not free: everyone using those tools adds it and signs in once, and free Claude allows only one. Split
  only for a different audience or a different trust level. Teran's own tools never belong in this repo.
- Display titles are free to change. A plugin can be renamed by adding `renames` to `marketplace.json` (documented for Claude Code,
  not for claude.ai or Cowork: test there first). Never rename the marketplace or the connector's key in `.mcp.json`.
- Renaming a tool keeps the connection; people may be asked to allow it again, and prompts naming it need updating.
- Finance and anything private never goes in a shared plugin.

## Rules
- Skills are for adults in separate homes: no shared-household wording, the reader's own time zone, store features optional.
- Never put secrets, personal notes or vault contents in the plugin.
- `setup-vault` states its ladder and rules twice (`SKILL.md` and `context-plan.html`): change both; a test compares them.
