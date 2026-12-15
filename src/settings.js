// Settings schema and chrome.storage.sync access. Requires GcxTime (timemath.js) loaded first.
// Settings = {zones: [{zone, label}], hideGoogleColumn: boolean, verticalNames: boolean}, zones in display order.
(() => {
  const STORAGE_KEY = 'settings';

  function normalizeSettings(raw) {
    const {isValidZone} = globalThis.GcxTime;
    const dropped = [];
    const zones = [];
    for (const entry of Array.isArray(raw?.zones) ? raw.zones : []) {
      const zone = entry?.zone;
      if (isValidZone(zone)) {
        zones.push({zone, label: typeof entry.label === 'string' ? entry.label.trim() : ''});
      } else {
        dropped.push(String(zone));
      }
    }
    const settings = {
      zones,
      hideGoogleColumn: raw?.hideGoogleColumn === true,
      verticalNames: raw?.verticalNames === true,
    };
    return {settings, dropped};
  }

  async function loadSettings() {
    const stored = await chrome.storage.sync.get(STORAGE_KEY);
    return normalizeSettings(stored[STORAGE_KEY]);
  }

  function saveSettings(settings) {
    return chrome.storage.sync.set({[STORAGE_KEY]: settings});
  }

  function onSettingsChanged(callback) {
    chrome.storage.sync.onChanged.addListener((changes) => {
      if (STORAGE_KEY in changes) callback();
    });
  }

  globalThis.GcxSettings = {STORAGE_KEY, normalizeSettings, loadSettings, saveSettings, onSettingsChanged};
  if (typeof module !== 'undefined') module.exports = globalThis.GcxSettings;
})();
