# Multi-TZ

## Packaging

- No build step and no npm dependencies. The store package is a ZIP of `manifest.json`, `src/`, `icons/` and `LICENSE`. Why: four small source files, and no third-party code in an extension we distribute.
- Firefox support is planned. Do it in the same packaging script, which writes a Firefox copy of the manifest (gecko add-on ID, data-collection declaration) into a second ZIP, not with a bundler. Reconsider tooling such as WXT only if TypeScript or npm libraries are needed.
