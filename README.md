# Multi-TZ: Extra Time Zones for Google Calendar

Brave/Chromium extension that adds any number of extra time-zone columns to Google Calendar's day, week and custom-days views. They sit to the left of Google's own columns, separated by a thin line, and look the same. Google's setting allows at most 3 zones.

![Week view with four extra time-zone columns next to Google's own](store/screenshots/1-week-view.png)

<p>
  <img src="store/screenshots/2-popup.png" width="49%" alt="The popup: add zones, label them and set their order">
  <img src="store/screenshots/3-zone-names.png" width="49%" alt="Zone names horizontal or vertical">
  <img src="store/screenshots/4-week-view-dark.png" width="49%" alt="Week view in Calendar's dark theme">
  <img src="store/screenshots/5-popup-dark.png" width="49%" alt="The popup in dark mode">
</p>

Calendar's main time zone is read from Calendar itself (its zone-name tooltip, e.g. "Brasilia Standard Time - Araguaína"). If that can't be matched to a zone (London and UTC show no city), the computer's zone is used, with a `[multi-tz]` warning if its offset differs from Calendar's.

Hours that fall on the previous or next day (relative to Calendar's main zone) are greyed out, in the extra columns and in Google's own secondary zones. Hover one in an extra column to see which day it is.

Plain Manifest V3, no build step, no dependencies. The only permission is `storage`, and the extension never touches the network.

## Install
1. Open `brave://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. After changing files, press the reload icon on the extension's card, then reload Calendar.

## Use
Click the extension icon:
- **Extra columns**: add zones (type a city, then pick it from the list with a click or ↓ + Enter), label them (optional, up to 12 characters) and reorder them. The list order is the left-to-right order on the calendar. Changes apply immediately.
- **Show Google Calendar's own column**: untick to hide Google's hour columns (all zones set in Calendar), leaving only yours.
- **Vertical zone names**: turns the names sideways (reading upward) so long names don't widen their columns. Applies to Google's columns too.

Changes to Google's own columns (hiding them, greyed hours, vertical names) only apply while you have at least one extra zone, so the calendar never ends up without hour labels.

## Known limits
- If daylight saving changes inside the shown week, a column can be an hour off for part of that week. Google's own columns have the same limit.
- Greyed hours in Google's own columns follow today's offsets. In a week from the other daylight-saving season, one row can be greyed wrongly if the two zones switch on different dates. The extra columns use the viewed week and stay right.

## When it breaks
Google changes Calendar's page without notice. If the columns disappear, open DevTools on Calendar and look for:

```
[multi-tz] Hour column not found; extra time zones not shown. ...
```

The page structure the extension relies on is in `docs/gcal-dom-notes.md`. Detection lives in `findNativeColumns` and `findNativeZones` in `src/content.js`; the styles it applies are in `src/content.css`.

## Tests
```
node --test
```
These cover the time calculations, settings handling, main-zone detection and the styling of Google's columns. The rest of the on-page part is checked by hand in Calendar.

## Publishing
1. Raise `version` in `manifest.json`. The Chrome Web Store rejects an upload whose version it already has.
2. Run `scripts/package.sh`. It runs the tests, stops if any fail, and writes `dist/multi-tz-<version>.zip`.
3. Upload that ZIP in the Chrome Web Store Developer Dashboard. The store signs it, so no `.crx` is needed.

The listing text, privacy-tab answers and images are in `store/`. The privacy policy the listing links to is `PRIVACY.md`.

## License
Copyright 2026 Multi-TZ contributors. Licensed under the Apache License 2.0; see `LICENSE`.
