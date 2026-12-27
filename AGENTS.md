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

## Layers: where a new thing goes
Split only with a direct reason; every extra install or sign-in is a step for family.
- **One** marketplace, **one** family plugin, **one** family connector (`Family tools`). A family feature is a tool in that connector
  plus, if needed, a skill in that plugin. Keep routines in the connector when possible: Gemini gets those without re-uploading.
- Reasons to split: a different audience (Teran's own tools: never in this repo), a separate app with its own access (openGym: its
  own connector, described in `data/connectors.json`, not bundled in `.mcp.json`), or a vendor's connector (Drive, Gmail).
- Finance and anything private never goes in a shared plugin.

## Rules
- Skills are for adults in separate homes: no shared-household wording, the reader's own time zone, store features optional.
- Never put secrets, personal notes or vault contents in the plugin.
- `setup-vault` states its ladder and rules twice (`SKILL.md` and `context-plan.html`): change both; a test compares them.
