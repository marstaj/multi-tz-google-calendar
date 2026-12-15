const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isValidZone,
  parseViewDate,
  instantForZonedHour,
  labelFromNative,
  zoneHeader,
  columnLabels,
  matchZones,
  parseGmtOffset,
  dayOffsetsForShift,
  zoneFromTooltip,
  matchesTooltipOffset,
  ALL_ZONES,
} = require('../src/timemath.js');

test('ALL_ZONES lists every supported zone plus UTC, sorted and without duplicates', () => {
  assert.ok(ALL_ZONES.includes('Asia/Tokyo'));
  assert.ok(ALL_ZONES.includes('UTC'));
  assert.deepEqual([...ALL_ZONES].sort(), ALL_ZONES);
  assert.equal(new Set(ALL_ZONES).size, ALL_ZONES.length);
});

test('isValidZone', () => {
  assert.equal(isValidZone('Asia/Tokyo'), true);
  assert.equal(isValidZone('UTC'), true);
  assert.equal(isValidZone('Mars/Olympus'), false);
  assert.equal(isValidZone(''), false);
});

test('parseViewDate reads the date from the Calendar URL', () => {
  const now = new Date('2026-12-14T12:00:00Z');
  assert.deepEqual(parseViewDate('/calendar/u/0/r/week/2026/12/14', now, 'Europe/London'), {year: 2026, month: 12, day: 14});
  assert.deepEqual(parseViewDate('/calendar/r/day/2026/3/9', now, 'Europe/London'), {year: 2026, month: 3, day: 9});
});

test('parseViewDate falls back to today in the given zone', () => {
  assert.deepEqual(parseViewDate('/calendar/u/0/r/week', new Date('2026-12-14T23:30:00Z'), 'Asia/Tokyo'), {year: 2026, month: 12, day: 15});
});

test('instantForZonedHour', () => {
  assert.equal(instantForZonedHour({year: 2026, month: 12, day: 14}, 9, 'Europe/London').toISOString(), '2026-12-14T09:00:00.000Z');
  assert.equal(instantForZonedHour({year: 2026, month: 7, day: 1}, 9, 'Europe/London').toISOString(), '2026-07-01T08:00:00.000Z');
});

test('instantForZonedHour on a nonexistent hour (spring-forward day) shifts forward', () => {
  // London skips 01:00-02:00 on 29 March 2026; 01:00 resolves to 02:00 BST.
  assert.equal(instantForZonedHour({year: 2026, month: 3, day: 29}, 1, 'Europe/London').toISOString(), '2026-03-29T01:00:00.000Z');
});

test('instantForZonedHour on a nonexistent hour west of UTC shifts back', () => {
  // New York skips 02:00-03:00 on 8 March 2026; 02:00 resolves to 01:00 EST.
  assert.equal(instantForZonedHour({year: 2026, month: 3, day: 8}, 2, 'America/New_York').toISOString(), '2026-03-08T06:00:00.000Z');
});

const US_LABELS = Array.from({length: 24}, (_, h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`);
const H24_LABELS = Array.from({length: 24}, (_, h) => `${String(h).padStart(2, '0')}:00`);

test('labelFromNative reuses Google\'s label for whole hours', () => {
  assert.equal(labelFromNative(US_LABELS, 17, 0), '5 PM');
  assert.equal(labelFromNative(US_LABELS, 0, 0), '12 AM');
  assert.equal(labelFromNative(H24_LABELS, 0, 0), '00:00');
});

test('labelFromNative adds minutes in Google\'s style for :30 and :45 offsets', () => {
  assert.equal(labelFromNative(US_LABELS, 13, 30), '1:30 PM');
  assert.equal(labelFromNative(US_LABELS, 13, 45), '1:45 PM');
  assert.equal(labelFromNative(H24_LABELS, 13, 30), '13:30');
  assert.equal(labelFromNative(['13.00'], 0, 30), '13.30');
});

test('zoneHeader prefers the custom label', () => {
  const t = new Date('2026-12-14T08:00:00Z');
  assert.equal(zoneHeader('Asia/Tokyo', 'TYO', t, 'en-US'), 'TYO');
  assert.equal(zoneHeader('Asia/Tokyo', '', t, 'en-US'), 'GMT+9');
  assert.equal(zoneHeader('America/New_York', '', t, 'en-US'), 'EST');
  assert.equal(zoneHeader('Asia/Kolkata', '', t, 'en-US'), 'GMT+5:30');
});

test('parseGmtOffset reads the offset from Google\'s zone tooltip', () => {
  assert.equal(parseGmtOffset('(GMT-03:00) Brasilia Standard Time - Araguaína'), -180);
  assert.equal(parseGmtOffset('(GMT+00:00) British Time'), 0);
  assert.equal(parseGmtOffset('(GMT+01:00) Central European Time'), 60);
  assert.equal(parseGmtOffset('(GMT+05:30) India Standard Time'), 330);
  assert.equal(parseGmtOffset('(GMT+00:00) Coordinated Universal Time'), 0);
  assert.equal(parseGmtOffset('GMT−3'), -180);
  assert.equal(parseGmtOffset('Mine'), null);
});

const TOOLTIP_ZONES = ['America/Araguaina', 'America/New_York', 'Europe/London', 'UTC'];
const DEC_15 = new Date('2026-12-15T12:00:00Z');

test('zoneFromTooltip finds the zone by city and checks the offset', () => {
  assert.equal(zoneFromTooltip('(GMT-05:00) Eastern Time - New York', TOOLTIP_ZONES, DEC_15), 'America/New_York');
});

test('zoneFromTooltip ignores accents in the city name', () => {
  assert.equal(zoneFromTooltip('(GMT-03:00) Brasilia Standard Time - Araguaína', TOOLTIP_ZONES, DEC_15), 'America/Araguaina');
});

test('zoneFromTooltip gives up when the offset disagrees or there is no city', () => {
  assert.equal(zoneFromTooltip('(GMT+05:00) Eastern Time - New York', TOOLTIP_ZONES, DEC_15), null);
  assert.equal(zoneFromTooltip('(GMT+00:00) Coordinated Universal Time', TOOLTIP_ZONES, DEC_15), null);
  assert.equal(zoneFromTooltip('(GMT+00:00) British Time', TOOLTIP_ZONES, DEC_15), null);
  assert.equal(zoneFromTooltip('(GMT-05:00) Eastern Time - Atlantis', TOOLTIP_ZONES, DEC_15), null);
});

test('matchesTooltipOffset checks a zone against the tooltip\'s offset at that moment', () => {
  assert.equal(matchesTooltipOffset('Europe/London', '(GMT+00:00) British Time', DEC_15), true);
  assert.equal(matchesTooltipOffset('Europe/London', '(GMT+00:00) British Time', new Date('2026-07-01T12:00:00Z')), false);
  assert.equal(matchesTooltipOffset('America/New_York', '(GMT+00:00) British Time', DEC_15), false);
  assert.equal(matchesTooltipOffset('Europe/London', 'Mine', DEC_15), false);
});

test('dayOffsetsForShift tells which hours land on another day', () => {
  assert.deepEqual(dayOffsetsForShift([0, 3, 4, 23], -240), [-1, -1, 0, 0]);
  assert.deepEqual(dayOffsetsForShift([10, 11, 23], 780), [0, 1, 1]);
  assert.deepEqual(dayOffsetsForShift([18, 19], 330), [0, 1]);
  assert.deepEqual(dayOffsetsForShift([0, 23], 0), [0, 0]);
});

const ZONES = ['America/New_York', 'America/Santo_Domingo', 'America/Toronto', 'Asia/Kolkata', 'Asia/Tokyo', 'Europe/London', 'UTC'];

test('matchZones finds a zone by any part of its name, ignoring case', () => {
  assert.deepEqual(matchZones('tok', ZONES), ['Asia/Tokyo']);
  assert.deepEqual(matchZones('KOLK', ZONES), ['Asia/Kolkata']);
});

test('matchZones accepts spaces for underscores', () => {
  assert.deepEqual(matchZones('new york', ZONES), ['America/New_York']);
});

test('matchZones ignores accents in the query', () => {
  const zones = ['America/Sao_Paulo', 'Europe/Zurich'];
  assert.deepEqual(matchZones('São Paulo', zones), ['America/Sao_Paulo']);
  assert.deepEqual(matchZones('zürich', zones), ['Europe/Zurich']);
});

test('matchZones ranks exact, then city-prefix, then substring matches', () => {
  assert.deepEqual(matchZones('to', ZONES), ['America/Toronto', 'Asia/Tokyo', 'America/Santo_Domingo']);
  assert.deepEqual(matchZones('utc', ZONES), ['UTC']);
});

test('matchZones with an empty query lists zones up to the limit', () => {
  assert.deepEqual(matchZones('', ZONES, 2), ['America/New_York', 'America/Santo_Domingo']);
});

test('columnLabels marks hours that fall on the next day', () => {
  const opts = {date: {year: 2026, month: 12, day: 14}, hours: [1, 14, 15], primaryZone: 'Europe/London', targetZone: 'Asia/Tokyo', nativeLabels: US_LABELS};
  assert.deepEqual(columnLabels(opts), [
    {label: '10 AM', dayOffset: 0},
    {label: '11 PM', dayOffset: 0},
    {label: '12 AM', dayOffset: 1},
  ]);
});

test('columnLabels marks hours that fall on the previous day', () => {
  const opts = {date: {year: 2026, month: 12, day: 14}, hours: [1, 4, 5], primaryZone: 'Europe/London', targetZone: 'America/New_York', nativeLabels: US_LABELS};
  assert.deepEqual(columnLabels(opts), [
    {label: '8 PM', dayOffset: -1},
    {label: '11 PM', dayOffset: -1},
    {label: '12 AM', dayOffset: 0},
  ]);
});

test('columnLabels marks the day change across a month boundary', () => {
  const opts = {date: {year: 2026, month: 12, day: 31}, hours: [23], primaryZone: 'Europe/London', targetZone: 'Asia/Tokyo', nativeLabels: US_LABELS};
  assert.deepEqual(columnLabels(opts), [{label: '8 AM', dayOffset: 1}]);
});

test('columnLabels shows minutes for a half-hour zone', () => {
  const opts = {date: {year: 2026, month: 12, day: 14}, hours: [8], primaryZone: 'Europe/London', targetZone: 'Asia/Kolkata', nativeLabels: US_LABELS};
  assert.deepEqual(columnLabels(opts), [{label: '1:30 PM', dayOffset: 0}]);
});

test('columnLabels follows each zone\'s own DST schedule', () => {
  // 15 March 2026: New York is on EDT, London still on GMT.
  const opts = {date: {year: 2026, month: 3, day: 15}, hours: [15], primaryZone: 'Europe/London', targetZone: 'America/New_York', nativeLabels: US_LABELS};
  assert.deepEqual(columnLabels(opts), [{label: '11 AM', dayOffset: 0}]);
});
