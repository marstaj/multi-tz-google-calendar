const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/timemath.js');
require('../src/content.js');
const {detectMainZone, nativeStyles} = globalThis.GcxContent;

const env = {now: new Date('2026-12-15T12:00:00Z'), browserZone: 'Europe/London'};

// detectMainZone warns at most once per page, so the silent cases run first.
test('detectMainZone takes the zone from a tooltip whose city and offset match', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal(detectMainZone('(GMT-03:00) Brasilia Standard Time - Araguaína', env), 'America/Araguaina');
  assert.equal(warn.mock.callCount(), 0);
});

test("detectMainZone silently uses this computer's zone when a cityless tooltip has its offset", (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal(detectMainZone('(GMT+00:00) British Time', env), 'Europe/London');
  assert.equal(warn.mock.callCount(), 0);
});

test("detectMainZone warns once when it falls back to this computer's zone against the tooltip", (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal(detectMainZone('(GMT+01:00) Central European Time', env), 'Europe/London');
  assert.equal(detectMainZone(null, env), 'Europe/London');
  assert.equal(warn.mock.callCount(), 1);
});

const zone = (name, offset) => ({
  column: `${name}-col`,
  rows: Array.from({length: 24}, (_, h) => `${name}${h}`),
  headerSizer: `${name}-sizer`,
  nameCell: `${name}-name`,
  offset,
});
const shown = {hideGoogleColumn: false, verticalNames: false};

test("nativeStyles greys the hours of Google's secondary zones that fall on another day", () => {
  const found = {zones: [zone('ny', -300), zone('tokyo', 540), zone('london', 0)], headerTexts: []};
  assert.deepEqual(nativeStyles(found, shown), [
    ...[0, 1, 2, 3, 4].map((h) => [`ny${h}`, 'off-day']),
    ...[15, 16, 17, 18, 19, 20, 21, 22, 23].map((h) => [`tokyo${h}`, 'off-day']),
  ]);
});

test('nativeStyles greys nothing when an offset is unknown', () => {
  assert.deepEqual(nativeStyles({zones: [zone('x', null), zone('london', 0)], headerTexts: []}, shown), []);
  assert.deepEqual(nativeStyles({zones: [zone('tokyo', 540), zone('x', null)], headerTexts: []}, shown), []);
});

test("nativeStyles only collapses and hides Google's columns when they are hidden", () => {
  const found = {zones: [zone('tokyo', 540), zone('london', 0)], headerTexts: []};
  assert.deepEqual(nativeStyles(found, {hideGoogleColumn: true, verticalNames: true}), [
    ['tokyo-col', 'collapsed'], ['tokyo-sizer', 'hidden'], ['tokyo-name', 'hidden'],
    ['london-col', 'collapsed'], ['london-sizer', 'hidden'], ['london-name', 'hidden'],
  ]);
});
