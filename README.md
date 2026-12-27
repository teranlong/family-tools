# family-tools: what we ship to assistants

One marketplace (`.claude-plugin/marketplace.json`), one plugin (`family-tools/`). The catalog of what is inside is generated:
`index.html`.

**Why one plugin:** one install and one update path, and each skill only loads when its description matches. Add a second plugin
only when some people should not get something, or it brings its own connector: Claude Free allows one custom connector, and whether
a plugin's connector counts toward that is not documented. So this plugin carries only the Family tools connector (recipes and Kroger today; later tools join it);
openGym stays a separate, optional connector.

## Add or change a skill
1. `node scripts/new-skill.mjs <name> "What it does." "Use when ..."` (or edit a file under `plugins/family-tools/`).
2. Fill in its `metadata` and steps. `node scripts/check.mjs` says what is missing.
3. Commit, pull request, merge. The release workflow does the rest: version, `catalog.json`, the site.

Never put secrets, personal notes or vault contents in the plugin.

## The data behind every view
| Fact | Written by hand in | |
|---|---|---|
| Skill: name, what, when | `SKILL.md` `name` and `description` | |
| Skill: title, icon, example, needs, tools, optional | `SKILL.md` `metadata` | `optional: "yes"` only when not for everyone |
| Connector address | `.mcp.json` (bundled) or `data/connectors.json` `url` | |
| Layers: how many, what adding one means | `data/platforms.json` `layers` | |
| Connector: title, what, sign-in, apps | `data/connectors.json` | also connections the plugin needs but does not ship |
| Connector tools | nobody: `node scripts/sync-tools.mjs` | copied from the server's source in `teranlong/infrastructure` |
| Where to get it, what works where | `data/platforms.json` | |
| Version, release date | nobody: the release | |

`catalog.json` is all of it, joined and checked (`schema: 1`). Build any visual from that file only. `site/index.html` is the first
one. Don't edit either by hand. A tool renamed on the server shows up here only after `sync-tools` is run.

The repo is **public** (since 2026-12-24), and so is the site the release workflow puts on GitHub Pages:
<https://teranlong.github.io/family-tools/>. Anyone can read everything here; signing in to a connector is still limited to the
family list.

## Family members
They follow one page, the site's **Set up** tab (<https://teranlong.github.io/family-tools/>). It is the only home for setup
steps (`data/platforms.json` `setup`); `teranlong/infrastructure` pages link to it and never copy it.

## Turning plugins on and off
- claude.ai and desktop: **Customize > Plugins**, open the plugin, use its toggle. Its connector can be disconnected on the same page.
- Claude Code: `/plugin`, **Installed** tab, Space. Or `claude plugin disable family-tools@family-tools`.
- Gemini app: turn the skill or the connected app off on gemini.google.com. CLI: `gemini skills disable <name>`.

## Gemini app (phone assistant)
Steps for people: [the setup page, Gemini](https://teranlong.github.io/family-tools/#gemini).
Sources: [custom apps](https://support.google.com/gemini/answer/17209137), [skills](https://support.google.com/gemini/answer/17094296).
- The bridge must allow each person's Gemini return address (`apps/mealie/STARTUP.md` in `teranlong/infrastructure`).
- Whether a custom app works by voice is not documented; a skill did not make Gemini use it unasked (November).
- Only `meal-planner` and `grocery-order` are worth uploading: the others need Claude or openGym.

## Family folder
For Google Drive, which Gemini can read: `node scripts/family-folder.mjs "<My Drive>/_FamilyHub"`. It rewrites the index and
`03-Skills/`, and leaves the family's own `01-Context/` and `02-Playbooks/` alone. Run it again after a release, or after adding a
file there. Share the folder as Viewer.

## Gemini CLI
Don't use it: it refuses free individual accounts (`IneligibleTierError`, tried 2026-12) and Google points them to Antigravity.

## If you installed family-kitchen
The old name stops working: a renamed marketplace can't be migrated. Remove the old one (`claude plugin uninstall
family-kitchen@family-kitchen`, `claude plugin marketplace remove family-kitchen`), then use "Get it". Your connector and Kroger sign-ins
are with the connector and are not lost.

## How updates reach people
A version string that does not change is never updated, so every change must bump it (step 2 does). Refreshing a marketplace and
updating a plugin are separate steps. Sources: [updates](https://code.claude.com/docs/en/plugins/host-marketplace),
[auto-update](https://code.claude.com/docs/en/discover-plugins). Whether claude.ai needs the bump too is not stated.
