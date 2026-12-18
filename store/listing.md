# Chrome Web Store listing

Text and answers for the developer dashboard, field by field. The name and summary come from `manifest.json` and can't be edited in the dashboard.

## Store listing tab

**Name** (manifest `name`, max 75 characters): Multi-TZ: Extra Time Zones for Google Calendar™

**Summary** (manifest `description`, max 132 characters): Adds any number of extra time-zone columns to Google Calendar's day and week views.

**Category:** Workflow & Planning

**Language:** English

**Detailed description:**

```
Multi-TZ adds extra time-zone columns to Google Calendar's day, week and custom-days views. Calendar's own setting stops at three zones; with Multi-TZ you can add as many as you need.

The extra columns sit to the left of Google's own, separated by a thin line, and look like part of Calendar.

FEATURES
• Add zones by typing a city and picking it from the list. Accents are optional.
• Label each column (up to 12 characters) and put the columns in any order.
• Hours that fall on the previous or next day are greyed out, in your columns and in Google's own secondary zones. Hover a greyed hour to see which day it is.
• Optionally hide Google's own hour columns and keep only yours.
• Optionally turn zone names sideways, so long names don't widen their columns.
• Calendar's main time zone is detected automatically.
• Changes apply immediately. With Chrome sync on, your zones follow you to your other computers.

PRIVACY
Multi-TZ has no servers and never uses the network. It runs only on calendar.google.com, reads the page to find the hour column and Calendar's time zone, and stores your zone list in Chrome's extension storage. Its only permission is storage. Privacy policy: https://github.com/marstaj/multi-tz-google-calendar/blob/develop/PRIVACY.md

KNOWN LIMITS
If daylight saving time changes inside the week on screen, a column can be an hour off for part of that week. Google's own columns have the same limit.

OPEN SOURCE
Source code and issue tracker: https://github.com/marstaj/multi-tz-google-calendar (Apache License 2.0)

Google Calendar is a trademark of Google LLC. Use of this trademark is subject to Google Permissions. Multi-TZ is not made or endorsed by Google.
```

**Graphic assets:**
- Store icon: `icons/icon128.png` (from the ZIP).
- Screenshots: `store/screenshots/*.png`, 1280×800, up to 5. Taken from a calendar holding only the made-up meetings in `store/demo-events.ics`, so no real events appear.
- Small promo tile: `store/promo-tile-440x280.png`.
- Marquee promo tile: `store/marquee-tile-1400x560.png`.
- Video: none.

**Official URL:** leave empty. It only accepts a site verified in Google Search Console, which github.com can't be.

**Homepage URL:** https://github.com/marstaj/multi-tz-google-calendar

**Support URL:** https://github.com/marstaj/multi-tz-google-calendar/issues

## Privacy practices tab

**Single purpose:**

```
Shows extra time-zone columns beside the hour labels in Google Calendar's day and week views.
```

**Permission justification, `storage`:**

```
Saves the user's list of extra time zones, their optional labels and two display options (show Google's own column, vertical zone names), so they persist between visits and sync between the user's browsers. Nothing else is stored.
```

**Host permission justification, `https://calendar.google.com/*`** (the content script's match pattern, if the form asks):

```
The content script runs only on Google Calendar. It reads the page to find the hour column and the name of Calendar's time zone, then inserts the extra columns next to it. Nothing read from the page leaves the browser.
```

**Remote code:** No, I am not using remote code.

**Data usage:**
- Data types collected: none. The extension reads Calendar's page and stores settings only inside the user's browser, and sends nothing to the developer or anyone else.
- Certifications: tick all three.

**Privacy policy URL:** https://github.com/marstaj/multi-tz-google-calendar/blob/develop/PRIVACY.md
