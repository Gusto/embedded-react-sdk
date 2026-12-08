# i18n

Run `npm run derive:i18n` after changing translations.

Only hand-edit `src/i18n/en/**.json` (the source strings). **Never hand-write or edit translations under `src/i18n/es_US/**` (or any other non-`en` locale)** — those files are populated exclusively by the Lokalise sync (`Pull Translations` workflow, PRs branched `lokalise-update-<hash>` and labeled `lokalise-translation`). A CI check (`.github/workflows/check-manual-translations.yaml`) fails any other PR that touches `src/i18n/es_US/**`. Add the new key only to `en`; the translation lands in other locales on the next Lokalise sync.
