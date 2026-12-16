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
