# Multi-TZ: Extra Time Zones for Google Calendar — design

## Intent
Google Calendar on the web shows at most 3 time-zone columns. I need more, displayed in the same way. The existing store extension that promised this is broken.

## Goals
- Any number of extra time-zone columns in the day, week, 4-day and custom-days views. They sit to the left of Google's own columns and look the same.
- They survive Calendar redrawing the page (switching weeks, changing views, resizing, dark mode).
- Zones are configured from the extension popup: add, remove, reorder, and an optional custom label for each.

## Non-goals
- Month, year and schedule views (they have no hour grid).
- Showing times in the event details popup.
- Re-implementing Google's own zone columns; the extension can only hide them.
- Working-hours shading.

## Anti-goals
- Sending calendar data anywhere. No network access, and no permissions beyond `storage`.
- Visibly slowing Calendar down.

## Constraints
- Runs in Brave as a plain unpacked Manifest V3 extension with no build step.
- Google Calendar's page structure is obfuscated and changes without notice, so expect occasional breakage and keep repairs small.

## Approaches
1. **Clone Google's hour-label column (chosen).** Copy Google's hour-label column once per extra zone and rewrite its labels. This matches the look, scrolling and dark mode for free. It depends on how Google builds that column, so it may need small repairs after Google updates.
2. Draw our own column over the grid, aligned to the measured hour lines. This depends less on Google's page structure, but the look has to be recreated by hand and alignment bugs are more likely.
3. Hover tooltip or side panel. Dropped because it is not the shape I want.

## Decided (my calls, open to correction)
- **Finding the column:** identify Google's hour-label column by its hour-label text, not by Google's CSS class names. Those names are obfuscated and change, which is the likely reason the store extension broke.
- **Keeping it up:** a page watcher puts the columns back before the next paint whenever Calendar redraws. The extension's own elements are tagged so re-adding is idempotent.
- **Time math:** each label's instant comes from the date being viewed (read from the Calendar URL, falling back to today) and the hour in Calendar's primary zone.
  - The primary zone is read from Calendar's zone-name tooltip ("(GMT-03:00) Brasilia Standard Time - Araguaína" → `America/Araguaina`, checked against the offset). If there's no match, the browser's zone is used, with a warning if its offset differs from the tooltip's. This replaced an earlier popup setting.
  - If a daylight-saving change falls inside the shown week, labels can be an hour off for part of that week. Google's own columns have the same limitation.
- **Labels:** the column header shows the custom label, or the zone's short name if no label is set.
  - Hour labels reuse Google's own label for that hour, so the 12/24-hour format and language match exactly. `Intl` doesn't: en-GB gives "5 pm" where Google shows "5 PM".
  - Zones with a non-whole-hour offset show minutes in the same style, for example "5:30 PM".
- **Order:** popup list order is left-to-right display order.
- **Hiding Google's columns:** a popup option, applied only while at least one extra zone exists, so the hour labels never disappear entirely.
- **Storage:** `chrome.storage.sync`, so the setup follows your Brave profile. Changes apply live, without reloading.
- **When it can't find the column:** leave the page untouched and log one clear console warning. No silent failure.
- **Tests:** unit tests for the time-label computation, settings, main-zone detection and the styling of Google's columns, using Node's built-in test runner, with no dependencies. The rest of the on-page part is checked manually in Brave against the live Calendar.
