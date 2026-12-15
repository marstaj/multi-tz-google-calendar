// Adds extra time-zone columns by cloning Google Calendar's hour-label column and its header cells.
// Google's class names are obfuscated and change, so elements are found by structure and text only.
// The page layout this relies on is described in docs/gcal-dom-notes.md; the styles are in content.css.
(() => {
  const LOG = '[multi-tz]';
  // On each clone's root; the value is the render key.
  const ATTR = 'data-gcx';
  // On every element content.css restyles, ours or Google's; the value names the style.
  const STYLE = 'data-gcx-style';
  const NO_HOUR_GRID = /\/r\/(month|year|agenda)(\/|$)/;
  const HOURS = Array.from({length: 24}, (_, h) => h);
  let warned = false;
  let warnTimer = 0;
  let warnedZone = false;
  // Calendar's main zone as read on the last full render. Changing it in Calendar redraws the page, forcing a new one.
  let mainZone = null;

  const childTexts = (el) => [...el.children].map((c) => c.textContent.trim());
  const byLeft = (a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left;

  /** The 24 equal-height children that hold one hour label each, in hour order, or null. */
  function hourRows(el) {
    const byHeight = Map.groupBy(el.children, (c) => c.getBoundingClientRect().height);
    const rows = [...byHeight].find(([height, list]) => height > 0 && list.length === 24)?.[1];
    return rows && rows.every((r) => /\d/.test(r.textContent)) ? rows : null;
  }

  /**
   * Google's hour columns, one per zone set in Calendar, left to right. Each has 24 hour rows and a sizing list:
   * hidden copies of every zone's name and labels, which makes all zone columns equally wide.
   */
  function findNativeColumns(doc) {
    // Several grids exist (the sidebar month calendar is one); only the main view's has hour rows.
    const columns = [];
    for (const el of doc.querySelectorAll('[role="grid"] *')) {
      if (el.childElementCount < 24 || el.closest(`[${ATTR}]`)) continue;
      const rows = hourRows(el);
      const sizer = rows && [...el.children].find((c) => !rows.includes(c) && c.childElementCount > 24);
      if (sizer) columns.push({el, rows, sizer});
    }
    return columns.sort((a, b) => byLeft(a.el, b.el));
  }

  /** A zone name's tooltip, e.g. "(GMT-03:00) Brasilia Standard Time - Araguaína", or null if there is none. */
  function nameTooltip(nameCell) {
    for (const el of nameCell.querySelectorAll('*')) {
      for (const attr of el.attributes) if (GcxTime.parseGmtOffset(attr.value) !== null) return attr.value;
    }
    return null;
  }

  /**
   * Google's zones, left to right with the main zone last. Each has an hour column, a sizing list in the header
   * (which sets the header's width), a cell in the zone-name row, and the offset from its name's tooltip.
   * Copies of the main zone's parts become the extra zones.
   */
  function findNativeZones(doc) {
    const columns = findNativeColumns(doc);
    if (!columns.length) return null;
    // Google puts the calendar's main zone next to the grid, and only its row i is hour i.
    const main = columns.at(-1);
    const grid = main.el.closest('[role="grid"]');
    const nativeLabels = main.rows.map((r) => r.textContent.trim());
    const labelSet = new Set(columns.flatMap((c) => c.rows.map((r) => r.textContent.trim())));
    const headerTexts = childTexts(main.sizer).filter((t) => !labelSet.has(t));

    // The sizing list is repeated once per zone in the header and once per zone in the name row.
    const signature = childTexts(main.sizer).join('|');
    const twins = [...grid.querySelectorAll('*')].filter((el) =>
      el.childElementCount === main.sizer.childElementCount &&
      !columns.some((c) => c.el.contains(el)) && !el.closest(`[${ATTR}]`) &&
      childTexts(el).join('|') === signature);
    const isNameCell = (el) => [...el.children].some((c) =>
      c.childElementCount === 0 && headerTexts.includes(c.textContent.trim()));
    const nameCells = twins.map((t) => t.parentElement).filter(isNameCell).sort(byLeft);
    const headerSizers = twins.filter((t) => !isNameCell(t.parentElement)).sort(byLeft);
    if (headerSizers.length !== columns.length || nameCells.length !== columns.length) return null;

    const zones = columns.map((c, i) => {
      const tooltip = nameTooltip(nameCells[i]);
      const offset = tooltip === null ? null : GcxTime.parseGmtOffset(tooltip);
      return {column: c.el, rows: c.rows, headerSizer: headerSizers[i], nameCell: nameCells[i], tooltip, offset};
    });
    return {zones, nativeLabels, headerTexts};
  }

  function cloneWithTexts(native, textMap, key) {
    const clone = native.cloneNode(true);
    // Detach the copy from Google's framework hooks and keep ids unique.
    for (const el of [clone, ...clone.querySelectorAll('*')]) {
      for (const attr of ['id', 'jsname', 'jsaction', 'jscontroller']) el.removeAttribute(attr);
    }
    clone.setAttribute(ATTR, key);
    const walker = clone.ownerDocument.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const mapped = textMap.get(node.textContent.trim());
      if (mapped !== undefined) node.textContent = mapped;
    }
    return clone;
  }

  // Rendering runs every frame while Calendar loads, so a miss only counts if it's still a miss two seconds later.
  function warnIfStillMissing(pathname) {
    if (warned || warnTimer || NO_HOUR_GRID.test(pathname)) return;
    warnTimer = setTimeout(() => {
      warnTimer = 0;
      if (findNativeZones(document) || NO_HOUR_GRID.test(location.pathname)) return;
      warned = true;
      console.warn(`${LOG} Hour column not found; extra time zones not shown. Google Calendar's layout may have changed — see docs/gcal-dom-notes.md.`);
    }, 2000);
  }

  /** Styles for the zone names under `root`: hidden in the lists Google sizes columns from, sideways elsewhere. */
  function nameStyles(root, names) {
    const styles = [];
    for (const el of root.querySelectorAll('*')) {
      if (el.childElementCount > 0 || !names.includes(el.textContent.trim())) continue;
      styles.push([el, el.parentElement.childElementCount > 24 ? 'hidden' : 'vertical']);
    }
    return styles;
  }

  /** Styles for Google's own zones: collapsed when hidden, otherwise greyed off-day hours and sideways names. */
  function nativeStyles(found, settings) {
    if (settings.hideGoogleColumn) {
      // Columns collapse rather than disappear: findNativeColumns needs their rows' heights on the next redraw.
      return found.zones.flatMap((z) => [[z.column, 'collapsed'], [z.headerSizer, 'hidden'], [z.nameCell, 'hidden']]);
    }
    const styles = [];
    const mainOffset = found.zones.at(-1).offset;
    for (const z of found.zones.slice(0, -1)) {
      if (mainOffset === null || z.offset === null) continue;
      GcxTime.dayOffsetsForShift(HOURS, z.offset - mainOffset).forEach((day, h) => {
        if (day !== 0) styles.push([z.rows[h], 'off-day']);
      });
    }
    if (settings.verticalNames) {
      for (const z of found.zones) {
        for (const part of [z.column, z.headerSizer, z.nameCell]) styles.push(...nameStyles(part, found.headerTexts));
      }
    }
    return styles;
  }

  /**
   * Calendar's main zone from its name tooltip. If that can't be matched (some tooltips have no city), this computer's
   * zone: silently when its offset agrees with the tooltip's, with a warning otherwise.
   */
  function detectMainZone(tooltip, env) {
    const zone = tooltip && GcxTime.zoneFromTooltip(tooltip, GcxTime.ALL_ZONES, env.now);
    if (zone) return zone;
    if (!warnedZone && !(tooltip && GcxTime.matchesTooltipOffset(env.browserZone, tooltip, env.now))) {
      warnedZone = true;
      console.warn(`${LOG} Couldn't tell Calendar's main time zone from ${JSON.stringify(tooltip)}; using this computer's (${env.browserZone}).`);
    }
    return env.browserZone;
  }

  function render(settings, env) {
    const {doc} = env;
    // The view date only depends on the zone when the URL has none (today); the last detected zone is good enough.
    const key = JSON.stringify([settings, GcxTime.parseViewDate(env.pathname, env.now, mainZone ?? env.browserZone)]);

    // Every clone carries the render key and the clone and styled-element counts, so a partial redraw by Google
    // (which drops clones or brings back an unstyled element) is noticed.
    const existing = [...doc.querySelectorAll(`[${ATTR}]`)];
    const upToDate = existing.length > 0 &&
      existing.length === Number(existing[0].getAttribute(`${ATTR}-total`)) &&
      doc.querySelectorAll(`[${STYLE}]`).length === Number(existing[0].getAttribute(`${ATTR}-styled`)) &&
      existing.every((e) => e.getAttribute(ATTR) === key);
    if (upToDate) return;
    existing.forEach((e) => e.remove());
    for (const el of doc.querySelectorAll(`[${STYLE}]`)) el.removeAttribute(STYLE);
    if (!settings.zones.length) return;

    const found = findNativeZones(doc);
    if (!found) {
      warnIfStillMissing(env.pathname);
      return;
    }
    const main = found.zones.at(-1);
    const first = found.zones[0];
    mainZone = detectMainZone(main.tooltip, env);
    const date = GcxTime.parseViewDate(env.pathname, env.now, mainZone);
    const rowIndexes = main.rows.map((r) => [...main.column.children].indexOf(r));
    const headerInstant = GcxTime.instantForZonedHour(date, 12, mainZone);
    // Vertical names leave the name row empty in layout terms; keep it at Google's height so names sit in place.
    const nameHeight = main.nameCell.getBoundingClientRect().height;
    const clones = [];
    const styles = [];
    let nextToGoogle;
    // List order is left-to-right: each copy goes right before Google's leftmost column, sizing list and name cell.
    for (const {zone, label} of settings.zones) {
      const labels = GcxTime.columnLabels(
        {date, hours: HOURS, primaryZone: mainZone, targetZone: zone, nativeLabels: found.nativeLabels});
      const textMap = new Map(found.nativeLabels.map((text, i) => [text, labels[i].label]));
      const header = GcxTime.zoneHeader(zone, label, headerInstant, env.locale);
      for (const text of found.headerTexts) textMap.set(text, header);

      const column = cloneWithTexts(main.column, textMap, key);
      labels.forEach(({dayOffset}, i) => {
        if (dayOffset === 0) return;
        const row = column.children[rowIndexes[i]];
        styles.push([row, 'off-day']);
        row.title = dayOffset < 0 ? 'Previous day' : 'Next day';
      });
      const headerSizer = cloneWithTexts(main.headerSizer, textMap, key);
      const nameCell = cloneWithTexts(main.nameCell, textMap, key);
      if (settings.verticalNames) nameCell.style.height = `${nameHeight}px`;
      first.column.before(column);
      first.headerSizer.before(headerSizer);
      first.nameCell.before(nameCell);
      for (const clone of [column, headerSizer, nameCell]) {
        if (settings.verticalNames) styles.push(...nameStyles(clone, [header]));
        clones.push(clone);
      }
      nextToGoogle = column;
    }
    // Hour area only: no line in the header above the zone names.
    if (!settings.hideGoogleColumn) styles.push([nextToGoogle, 'edge']);
    styles.push(...nativeStyles(found, settings));

    for (const [el, style] of styles) el.setAttribute(STYLE, style);
    const styled = String(doc.querySelectorAll(`[${STYLE}]`).length);
    for (const clone of clones) {
      clone.setAttribute(`${ATTR}-total`, String(clones.length));
      clone.setAttribute(`${ATTR}-styled`, styled);
    }
  }

  function currentEnv() {
    return {
      doc: document,
      pathname: location.pathname,
      now: new Date(),
      browserZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: document.documentElement.lang || navigator.language,
    };
  }

  async function start() {
    let settings;
    const reload = async () => {
      const {settings: loaded, dropped} = await GcxSettings.loadSettings();
      if (dropped.length) console.warn(`${LOG} Ignoring invalid time zones:`, dropped);
      settings = loaded;
    };
    await reload();

    let frame = 0;
    let renderFailed = false;
    const observer = new MutationObserver(() => schedule());
    const observe = () => observer.observe(document.body, {childList: true, subtree: true});
    const run = () => {
      // Our own inserts must not retrigger the observer.
      observer.disconnect();
      try {
        render(settings, currentEnv());
      } catch (e) {
        if (!renderFailed) console.error(`${LOG} Rendering failed; later failures on this page aren't logged.`, e);
        renderFailed = true;
      } finally {
        observe();
      }
    };
    // Calendar redraws the gutter on clicks and drops our clones. Re-render before the next paint, so no frame
    // shows the grid without them (a 150 ms debounce made the grid jump left and right). One render per frame.
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        run();
      });
    };

    GcxSettings.onSettingsChanged(() => {
      reload().then(schedule, (e) => console.error(`${LOG} Reloading settings failed`, e));
    });
    observe();
    schedule();
  }

  globalThis.GcxContent = {findNativeZones, render, start, detectMainZone, nativeStyles};
  if (globalThis.chrome?.storage) {
    start().catch((e) => console.error(`${LOG} Failed to start`, e));
  }
})();
