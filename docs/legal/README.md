# Terms and Privacy Policy

`TERMS.md` and `PRIVACY_POLICY.md` are exported from the text the app shows
(`mobile/src/data/legal.js`), for the website. Don't edit them by hand. Change
`legal.js`, then run `node scripts/export-legal.mjs` from `mobile/`.

The business name, contact email, governing state and "last updated" date come
from `mobile/src/config/client.js`. Fill those in, rerun the export, and have
both documents reviewed by someone with legal training before launch.

If a change needs users to agree again, bump `LEGAL_VERSION` in `legal.js`.
Accounts record the version they agreed to at sign-up (`legalAcceptedVersion`).
