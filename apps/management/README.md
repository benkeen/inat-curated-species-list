# Management app

This is a complete, self-contained node app to allow users to log in and manage the curated species list. You can use it to:

- input and customize your baseline species
- customize the curator list,
- ping iNat's API to generate the curated species list
- generate the data files for use by your website (optional)
- visualize the curated checklist
- control the "new additions" start date, and visibility/presence of that feature + the Taxon Changes information.

The default Checklist page displays the generated checklist. Use the Management
menu for data management and **Generate checklist** to update the checklist files.
**Checklist candidates** lists reported species not yet on the curated or baseline
lists, for curator review. Its management page is at `/checklist-candidates`;
existing `/unconfirmed-species` bookmarks redirect there. The generated data
remains in `unconfirmed-species.json`. Notes added to candidates are stored by taxon ID in
`checklist-candidate-notes.json` in the backup folder. The notes are independent
of candidate checks and remain available if a species leaves and later reappears
on the list. Track this file in git to retain its history; notes do not record an
author.
Project, backup, and publishing settings remain available in the settings menu.

## Historical checklist checkpoint

An optional `checklist-history.json` file in the backup folder preserves a published
checkpoint: `through` is the publication cutoff timestamp, `speciesIds` contains
the species already on that checklist, `newAdditions` contains its published new
additions, and `taxonChanges` contains its published taxon changes grouped by year.
Track this file in git alongside the baseline. Generation retains those historical
events and adds later events from the current observations; species already on the
checkpoint or current baseline are not treated as new additions.

The configured omitted-observer list applies to species, new additions, and taxon
changes calculated from observation packets. Historical events are retained as
published, even if they refer to observations that are now excluded. Baseline-only
species have zero current curator reviews unless supported by included observations.
Maintaining baseline taxonomy remains a manual responsibility.

## Accounts and hosting

Admins can create, disable, and edit accounts; both admins and users can use the management features. Passwords are stored as Argon2id hashes in `server/generated/accounts.json`, which is excluded from git. Create the first admin once on the server with `pnpm --filter management-app create-admin`; there is no public signup.

Accounts use email addresses to sign in. Existing username-based accounts can still sign in using their previous username in the email field until an admin updates them to an email address on the Accounts page.
New accounts, including the first administrator, require a first and last name. Existing accounts without names remain usable; an admin can add their names on the Accounts page.
Signed-in users can update their own name, email, and password from the account menu. Only administrators can change account roles and status.

Host the app on one persistent Node server with writable storage. Serve the UI over HTTPS and route same-origin `/api/*` requests to the management API. Keep the account file on persistent storage (set `ACCOUNTS_FILE` to a persistent path if deployments replace the app directory). When running behind a trusted HTTPS reverse proxy, set `NODE_ENV=production` and `TRUST_PROXY=1`. Sessions are kept in memory, so a server restart signs users out; run one server process.

**Update iNat data** saves observation packets in
`temp/inat-curated-observation-data/` in the backup folder for the separate
checklist generation step. Its last successful download is recorded in
`inat-data-log.json` in the backup folder. Track these files in git if their
history is needed; backup repositories may ignore the `temp/` folder. Test mode
does not replace the saved packets or update the download record. A full update
also refreshes `curated-species.json` and the curator review summary; failures
to refresh either are reported on the update page.

<!-- # React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default tseslint.config({
  extends: [
    // Remove ...tseslint.configs.recommended and replace with this
    ...tseslint.configs.recommendedTypeChecked,
    // Alternatively, use this for stricter rules
    ...tseslint.configs.strictTypeChecked,
    // Optionally, add this for stylistic rules
    ...tseslint.configs.stylisticTypeChecked,
  ],
  languageOptions: {
    // other options...
    parserOptions: {
      project: ['./tsconfig.node.json', './tsconfig.app.json'],
      tsconfigRootDir: import.meta.dirname,
    },
  },
})
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default tseslint.config({
  plugins: {
    // Add the react-x and react-dom plugins
    'react-x': reactX,
    'react-dom': reactDom,
  },
  rules: {
    // other rules...
    // Enable its recommended typescript rules
    ...reactX.configs['recommended-typescript'].rules,
    ...reactDom.configs.recommended.rules,
  },
})
``` -->
