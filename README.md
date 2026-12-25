# family-tools: what we ship to assistants

One marketplace (`.claude-plugin/marketplace.json`), one plugin (`family-tools/`). The catalog of what is inside is generated:
`xray.html`.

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
They follow one page, [Set up your assistant](https://start.teranlong.com/assistant/), which is the only home for the connector steps (its source is
`apps/family-help/help-assistant.md` in `teranlong/infrastructure`). Don't copy them here: link.

## Turning plugins on and off
- claude.ai and desktop: **Customize > Plugins**, open the plugin, use its toggle. Its connector can be disconnected on the same page.
- Claude Code: `/plugin`, **Installed** tab, Space. Or `claude plugin disable family-tools@family-tools`.
- Gemini app: turn the skill or the connected app off on gemini.google.com. CLI: `gemini skills disable <name>`.

## Gemini app (phone assistant)
The same `SKILL.md` files work, uploaded by hand: there is no marketplace and no automatic update. The connector is added on the
web, the bridge must allow that person's Gemini return address (`apps/mealie/STARTUP.md` in `teranlong/infrastructure`), and Gemini is sure to use it only when
picked with `@`. Whether a custom connector works by voice is not stated. In November a Gemini skill did not make it call the connector
unasked, so test before relying on it.

## Gemini CLI
The connector is an entry in `~/.gemini/settings.json`. A Gemini *extension* could bundle it with the skills, but only from a repo
whose root holds `gemini-extension.json`, so not from this one. Google has replaced Gemini CLI with Antigravity for unpaid and
Google One users ([docs](https://geminicli.com/docs/cli/skills/)), so don't build further on it without checking. Not tried here.

## If you installed family-kitchen
The old name stops working: a renamed marketplace can't be migrated. Remove the old one (`claude plugin uninstall
family-kitchen@family-kitchen`, `claude plugin marketplace remove family-kitchen`), then use "Get it". Your connector and Kroger sign-ins
are with the connector and are not lost.

## How updates reach people
A version string that does not change is never updated, so every change must bump it (step 2 does). Refreshing a marketplace and
updating a plugin are separate steps. Sources: [updates](https://code.claude.com/docs/en/plugins/host-marketplace),
[auto-update](https://code.claude.com/docs/en/discover-plugins). Whether claude.ai needs the bump too is not stated.
