// Pure time-zone math shared by the content script, the popup and the Node tests.
// Classic script (content scripts can't be ES modules): exposes globalThis.GcxTime.
(() => {
  const ALL_ZONES = Object.freeze([...new Set([...Intl.supportedValuesOf('timeZone'), 'UTC'])].sort());

  function isValidZone(zone) {
    if (typeof zone !== 'string' || zone === '') return false;
    try {
      new Intl.DateTimeFormat('en-US', {timeZone: zone});
      return true;
    } catch (e) {
      if (e instanceof RangeError) return false;
      throw e;
    }
  }

  function zonedParts(zone, t) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(t));
    const out = {};
    for (const p of parts) if (p.type !== 'literal') out[p.type] = Number(p.value);
    return out;
  }

  function offsetMinutes(zone, t) {
    const p = zonedParts(zone, t);
    const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    // Drop sub-second precision of t so the difference is whole minutes.
    return Math.round((wall - Math.floor(t / 1000) * 1000) / 60000);
  }

  function parseViewDate(pathname, now, zone) {
    const m = /\/r\/[a-z]+\/(\d{4})\/(\d{1,2})\/(\d{1,2})/.exec(pathname);
    if (m) return {year: Number(m[1]), month: Number(m[2]), day: Number(m[3])};
    const p = zonedParts(zone, now.getTime());
    return {year: p.year, month: p.month, day: p.day};
  }

  // Second pass corrects the offset when the first guess lands across a DST change;
  // a nonexistent wall time (spring forward) moves an hour later in zones at or east of UTC, an hour earlier west of it.
  function instantForZonedHour(date, hour, zone) {
    const guess = Date.UTC(date.year, date.month - 1, date.day, hour);
    let t = guess - offsetMinutes(zone, guess) * 60000;
    t = guess - offsetMinutes(zone, t) * 60000;
    return new Date(t);
  }

  // Google's labels don't follow Intl for the page language (en-GB Calendar shows "5 PM", Intl gives "5 pm"),
  // so labels are built from Google's own label for that hour. nativeLabels[h] is the label for hour h (0-23).
  function labelFromNative(nativeLabels, hour, minute) {
    const base = nativeLabels[hour];
    if (minute === 0) return base;
    const mm = String(minute).padStart(2, '0');
    if (/\d[:.]00/.test(base)) return base.replace(/([:.])00/, `$1${mm}`);
    return base.replace(/\d{1,2}/, `$&:${mm}`);
  }

  function zoneHeader(zone, label, instant, locale) {
    const trimmed = (label || '').trim();
    if (trimmed) return trimmed;
    return new Intl.DateTimeFormat(locale, {timeZone: zone, timeZoneName: 'short'})
      .formatToParts(instant)
      .find((p) => p.type === 'timeZoneName').value;
  }

  /** Per primary-zone hour: the target zone's label, and its calendar day relative to `date` (-1, 0 or 1). */
  function columnLabels({date, hours, primaryZone, targetZone, nativeLabels}) {
    const day = Date.UTC(date.year, date.month - 1, date.day);
    return hours.map((h) => {
      const p = zonedParts(targetZone, instantForZonedHour(date, h, primaryZone).getTime());
      return {
        label: labelFromNative(nativeLabels, p.hour, p.minute),
        dayOffset: Math.round((Date.UTC(p.year, p.month - 1, p.day) - day) / 86400000),
      };
    });
  }

  /** Lowercase, accents removed, runs of spaces and underscores as one "_", so "São Paulo" compares equal to "sao_paulo". */
  function foldName(s) {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[\s_]+/g, '_');
  }

  /** Zones matching a typed query, ignoring case and accents, best first: exact name, then city-name prefix, then anywhere. */
  function matchZones(query, zones, limit = 50) {
    const q = foldName(query.trim());
    const rank = (zone) => {
      const z = zone.toLowerCase();
      if (z === q) return 0;
      if (z.slice(z.lastIndexOf('/') + 1).startsWith(q)) return 1;
      return z.includes(q) ? 2 : -1;
    };
    return zones
      .map((zone) => ({zone, r: rank(zone)}))
      .filter((m) => m.r >= 0)
      .sort((a, b) => a.r - b.r || (a.zone < b.zone ? -1 : 1))
      .slice(0, limit)
      .map((m) => m.zone);
  }

  /** Minutes east of GMT from text like "(GMT-03:00) Brasilia Standard Time", or null if there is none. */
  function parseGmtOffset(text) {
    const m = /GMT([+\-−])(\d{1,2})(?::?(\d{2}))?/.exec(text);
    if (!m) return null;
    const minutes = Number(m[2]) * 60 + Number(m[3] ?? 0);
    return m[1] === '+' ? minutes : -minutes;
  }

  /**
   * The zone behind a Google tooltip like "(GMT-03:00) Brasilia Standard Time - Araguaína": one whose city matches and
   * whose offset at `now` is the tooltip's. Null if there's no city, no such zone, or the offset disagrees.
   */
  function zoneFromTooltip(text, zones, now) {
    const offset = parseGmtOffset(text);
    const dash = text.lastIndexOf(' - ');
    if (offset === null || dash < 0) return null;
    const city = foldName(text.slice(dash + 3).trim());
    return zones.find((zone) =>
      foldName(zone.slice(zone.lastIndexOf('/') + 1)) === city && offsetMinutes(zone, now.getTime()) === offset) ?? null;
  }

  /** Whether `zone` is at the offset a Google tooltip states, at `now`. False if the tooltip has no offset. */
  function matchesTooltipOffset(zone, text, now) {
    const offset = parseGmtOffset(text);
    return offset !== null && offsetMinutes(zone, now.getTime()) === offset;
  }

  /** For each main-zone hour, the day (-1, 0 or 1) it falls on in a zone `shiftMinutes` ahead of the main zone. */
  function dayOffsetsForShift(hours, shiftMinutes) {
    return hours.map((h) => Math.floor((h * 60 + shiftMinutes) / 1440));
  }

  globalThis.GcxTime = {
    ALL_ZONES,
    zoneFromTooltip,
    matchesTooltipOffset,
    parseGmtOffset,
    dayOffsetsForShift,
    matchZones,
    isValidZone,
    parseViewDate,
    instantForZonedHour,
    labelFromNative,
    zoneHeader,
    columnLabels,
  };
  if (typeof module !== 'undefined') module.exports = globalThis.GcxTime;
})();
