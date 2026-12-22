# Uhlaka's languages

The words of [Uhlaka](https://github.com/uhlaka-devs/uhlaka)'s admin and of
the sites it makes, in every language the community translates
([ADR 0137](https://github.com/uhlaka-devs/uhlaka/blob/main/docs/adr/0137-languages-translated-by-the-community.md)).
English is the program's own, and Romanian ships inside it; every other
language lives here and is downloaded by a site only when its owner chooses
it, in Settings or on the first page of a new site.

**To translate, use Weblate**, not pull requests: the project is `uhlaka`
on Hosted Weblate. Each message carries its key, which names the screen it is
on, and a `{place}` that you keep as it is. Suggestions become translations
when a reviewer of that language approves them.

## What is here

| Path | What it is |
| --- | --- |
| `core/en.json` | English, every message of the program, in Weblate's i18next v4 form (a message that depends on a number as `<key>_one`, `<key>_other`, …). Written from `uhlaka`'s `main` by the `sync` workflow; never edit it by hand. |
| `core/<language>.json` | One language, written by Weblate (and by the AI's first pass for what nobody has translated yet). |
| `extensions/<name>/` | The words of one extension of `uhlaka-extensions`, keyed by their English (`bun scripts/extension-source.ts <checkout>`). Run it again when an extension changes its words: `sync` does not. |
| `languages.config.json` | The languages offered, their names in themselves, and the share translated before one is offered (90%, AI drafts counting). |
| `glossary/<language>.csv` | The names of Uhlaka's things in that language: Weblate's glossary, and what the AI's first pass is told. `en.csv` has the terms and their meanings alone, for a new language. |

## How a language reaches a site

1. **sync** (daily): English from `uhlaka`'s `main`, then a first pass by AI
   for what each language lacks (`scripts/draft.ts`, with the secret
   `ANTHROPIC_API_KEY`). A draft arrives on Weblate as translated but not
   approved, so reviewers still see it; a person's translation is never
   replaced.
2. **release** (with each release of Uhlaka): every language at 90% or more
   becomes a pack, checked by the program's own tool and signed with the key
   that signs extensions (secret `UHLAKA_EXTENSION_KEY`). It is published in
   the release `uhlaka-v<version>`, with the list `languages.json` in the
   release `catalog`: each language, how much is translated, how much people
   reviewed (from Weblate, secret `WEBLATE_TOKEN`), and each file's SHA-256
   and signature.
3. A site reads the list at most once a day, downloads a language when it is
   chosen, checks its SHA-256 and signature, and keeps it beside the site. A
   language that people have reviewed less than 90% of is named "not yet
   reviewed by people" in the admin.

## Setting up Weblate (once, by the project's owners)

- Project `uhlaka`, under Hosted Weblate's free plan for libre projects.
- Component `core`: this repository, file format **i18next JSON file v4**,
  file mask `core/*.json`, monolingual base file `core/en.json`, **review
  workflow on** (approved strings). Flag on the component:
  `placeholders:r"\{\w+\}"`. Push to `main`.
- A component per extension: file format **JSON file**, file mask
  `extensions/<name>/*.json`, base `extensions/<name>/en.json`.
- Glossary: upload `glossary/<language>.csv` to each language of the glossary component (format: CSV file).
- Reviewers: the team for Romanian; for another language, chosen from those
  who translated a good share of it, then proposed by them.

## Licence

The translations are MIT ([LICENSE](LICENSE)), as the program's language
packs are. By translating you agree to publish your work under it.
