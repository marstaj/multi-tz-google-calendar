const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/timemath.js');
const {normalizeSettings, onSettingsChanged} = require('../src/settings.js');

test('normalizeSettings fills defaults for missing data', () => {
  assert.deepEqual(normalizeSettings(undefined), {
    settings: {zones: [], hideGoogleColumn: false, verticalNames: false},
    dropped: [],
  });
});

test('normalizeSettings drops invalid zones and reports them, keeps the rest in order', () => {
  const raw = {zones: [{zone: 'Asia/Tokyo', label: ' TYO '}, {zone: 'Nope/X'}, {zone: 'UTC'}]};
  assert.deepEqual(normalizeSettings(raw), {
    settings: {
      zones: [{zone: 'Asia/Tokyo', label: 'TYO'}, {zone: 'UTC', label: ''}],
      hideGoogleColumn: false,
      verticalNames: false,
    },
    dropped: ['Nope/X'],
  });
});

test('normalizeSettings ignores the main-zone setting saved by older versions', () => {
  assert.deepEqual(normalizeSettings({primaryZone: 'Europe/London', zones: []}).settings,
    {zones: [], hideGoogleColumn: false, verticalNames: false});
});

test('normalizeSettings keeps the on/off options only when they are exactly true', () => {
  assert.equal(normalizeSettings({hideGoogleColumn: true}).settings.hideGoogleColumn, true);
  assert.equal(normalizeSettings({hideGoogleColumn: 'yes'}).settings.hideGoogleColumn, false);
  assert.equal(normalizeSettings({verticalNames: true}).settings.verticalNames, true);
  assert.equal(normalizeSettings({verticalNames: 1}).settings.verticalNames, false);
});

test('onSettingsChanged calls back for changes to the settings key only', (t) => {
  let listener;
  globalThis.chrome = {storage: {sync: {onChanged: {addListener: (fn) => { listener = fn; }}}}};
  t.after(() => { delete globalThis.chrome; });
  let calls = 0;
  onSettingsChanged(() => calls++);
  listener({settings: {newValue: {zones: []}}});
  listener({somethingElse: {newValue: 1}});
  assert.equal(calls, 1);
});
