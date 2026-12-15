# Google Calendar page structure (as of 2026-12-15)

What `src/content.js` relies on. Class names below are Google's obfuscated ones at inspection time, for orientation only; the code never uses them.

Each zone set in Calendar (1–3) has three parts. They're laid out left to right in the same order, and the **main zone is the last one, next to the grid**.

## Hour column
- Lives inside the main view's `[role="grid"]`. The sidebar month calendar is also a `[role="grid"]` and comes first in the document.
- One element per zone (`R6TFwe`), side by side in a gutter (`lqYlwe`, `display: flex`, `overflow: hidden`). Each has:
  - 24 rows of equal height (40px), one per hour of the **main** zone, starting at midnight. Row 0's label is hidden by CSS. Only in the main zone's column is row i labelled hour i; another zone's row 0 shows its own time at main-zone midnight.
  - 1 sizing list (`OJ7yFe`): hidden copies of every zone's name and 24 labels (25 entries per zone). Every zone column, header list and name cell holds the same list, so they're all equally wide.
- Google syncs the gutter's `scrollTop` with the scrolling grid next to it, so clones inside the gutter scroll with it.

## Header
- Header row above the grid: one gutter header cell (`UqLcs`) for all zones, then the day headers.
- The header cell's width comes from one sizing list per zone (`OJ7yFe XPD3Ld`, `display: inline-block`), side by side. An extra zone adds one more list there.
- Found as copies of the main column's sizing list outside the hour columns. The copies whose parent also holds a visible zone name are name cells; the rest are header lists.

## Zone-name row
- The visible names ("GMT-3", or the label set in Calendar) are cells (`PyEKPe`, `display: table-cell`) of one table (`oS7yvd`). The table is absolutely positioned against the whole view and sits inside the header cell. So `visibility: hidden` on the header cell would hide the names, extra zones included.
- Each name element's `data-text` tooltip carries the zone's offset and city, e.g. `(GMT-03:00) Brasilia Standard Time - Araguaína`. The offset greys off-day hours in Google's own columns; the main zone's city, checked against its offset, tells which zone Calendar's main zone is. Some zones have no city (UTC, and London as "(GMT+00:00) British Time") and can't be matched.

## Redraws
- Clicking in the grid (e.g. opening an event draft) makes Google redraw the gutter and header, which throws away the clones. They must be put back before the next paint; any delay shows as the grid jumping sideways.

## Views
- Hour column present: day, week, 4 days, custom days.
- No hour column: month, year, schedule (`/r/month`, `/r/year`, `/r/agenda`). No warning is logged there.

## Not yet inspected
- Dark theme.
