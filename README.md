# CFES office monitors

Three live KPI boards for the office TVs (Yodeck players), fed directly by Zoho CRM, Zoho Projects and Zoho Desk.

| Path | Monitor | Data |
| --- | --- | --- |
| `/left` | Inside Sales | Leads, closed activities, calls, meetings (Zoho CRM) |
| `/middle` | Sales Pipeline | Open deals by stage, closed-won by month (Zoho CRM Deals) |
| `/right` | Operations | Projects created, designs, permits, installs (Zoho Projects tasks); incoming and closed service tickets (Zoho Desk) |

Each board is a fixed 1920×1080 layout that scales to fit any screen. The look comes from a **theme pack** (see [Themes](#themes)). The default pack is the CFES brand: plain near-black, a green-to-orange gradient strip across the top and on each card. Inter for text (from Google Fonts; Verdana if it can't load).

**Phone view (`/m`):** the same three boards as swipeable screens (swipe left/right or tap a tab; each screen scrolls up and down). Tap any number, bar, row or grid cell to see the records behind it: name, owner, date, amount, and a link to the record in Zoho. Each list uses the same rule as the number on the board, so it always adds up. See [Phone view](#phone-view).

**Data schedule:** the server pulls Zoho once when it starts, then only at the times in `REFRESH_TIMES` (Eastern time; the code default is `07:00,12:00,16:00`, and `render.yaml` sets every 30 minutes from 6:00 AM to 7:00 PM, 27 pulls a day). The board headers show just the board name (plus "refresh delayed" when data is late); `/status?key=…` shows when each source was last pulled. The pages check this server's cached copy every `POLL_SECONDS` (default 300) and swap in new numbers without a full reload, because Yodeck does not reload a lone web page on its own. Those checks never call Zoho.

No dependencies: Node 20+, `node server.js`.

## Security model

- **Read-only Zoho access.** A Zoho Self Client refresh token with only these scopes:
  `ZohoCRM.coql.READ,ZohoCRM.modules.leads.READ,ZohoCRM.modules.calls.READ,ZohoCRM.modules.tasks.READ,ZohoCRM.modules.events.READ,ZohoCRM.modules.deals.READ,ZohoProjects.projects.READ,ZohoProjects.tasks.READ,Desk.tickets.READ,Desk.search.READ`
- **Secrets live only in Render environment variables**, never in the repo or on the players.
- **Fail closed.** With no `DASH_KEY` (or `DASH_USER` + `DASH_PASS`) set, every board request returns 401. Only `/healthz`, `/logo.png` and the phone view's sign-in page are reachable without a key; the phone view's data needs a sign-in from today's QR code, and with no `MOBILE_SECRET` the phone view is off.
- **Access options:** `?key=<DASH_KEY>` in the Yodeck URL, or HTTP Basic Auth (`https://user:pass@host/left`). Comparisons are constant-time.
- **Network:** restrict the service to the office's public IP with Render's inbound IP rules (Settings → Networking), or set `ALLOWED_IPS` (comma-separated).
- Responses send `no-store`, `noindex`, `nosniff` and `no-referrer` (so the key never leaks in a Referer header).
- **Phone view sign-in:** see [Phone view](#phone-view). The TV key can't open `/m`, and `/m` doesn't use the TV key or `ALLOWED_IPS`.
- One failed Zoho source never blanks the others: it keeps its last good data and the board shows "refresh delayed". The same flag appears if data is older than the longest gap between scheduled pulls plus an hour.

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REFRESH_TOKEN` | yes | From a Zoho Self Client (api-console.zoho.com) |
| `DASH_KEY` | yes* | Long random string, used as `?key=` |
| `DASH_USER`, `DASH_PASS` | yes* | Alternative to `DASH_KEY` (Basic Auth) |
| `ALLOWED_IPS` | no | Comma-separated client IPs allowed |
| `ZOHO_PORTAL_ID` | no | Defaults to the CFES Projects portal |
| `ZOHO_DESK_ORG_ID` | for tickets | The Zoho Desk org id (Desk → Setup → Developer Space → API). Without it the two ticket tiles show "waiting for Zoho" and `/status` shows the error. |
| `REFRESH_TIMES` | no | Zoho pull times, Eastern, comma-separated `HH:MM`. Default `07:00,12:00,16:00` |
| `POLL_SECONDS` | no | How often the page checks the server's cache. Default 300 (no Zoho calls) |
| `THEME` | no | Theme pack for the TV boards: `auto` (default), `default`, `christmas`. See [Themes](#themes). |
| `ZOHO_ACCOUNTS_URL`, `ZOHO_CRM_API`, `ZOHO_PROJECTS_API`, `ZOHO_DESK_API` | no | Defaults to the US (.com) data center |
| `MOBILE_SECRET` | for `/m` | Long random string that signs the daily QR code and phone sessions. Without it the phone view is off and no QR shows on the boards. Changing it signs everyone out. |
| `PUBLIC_URL` | no | e.g. `https://<service>.onrender.com`. The address the QR code points to. Defaults to the address the TV used to load the board. |
| `ZOHO_CRM_ORG_URL` | no | e.g. `https://crm.zoho.com/crm/org123456789`. Turns phone records into links to the CRM record. |
| `ZOHO_PROJECTS_URL` | no | e.g. `https://projects.zoho.com/portal/<portal name>`. Turns project and task records into links to the project. |

\* At least one of `DASH_KEY` or the `DASH_USER`/`DASH_PASS` pair.

`/status?key=…` shows each source's last fetch time, row count and any error.

## Themes

A theme pack re-skins all three TV boards (colours, plus optional decorations and an animated overlay) without touching the layout or the numbers. Packs live in `src/themes/`:

| Pack | Look | `auto` dates (Eastern) |
| --- | --- | --- |
| `default` | The original CFES brand look | whenever no other pack's dates apply |
| `christmas` | Pine green and holiday red on evergreen black, candy-cane strip, twinkling lights, holly by the title, light snowfall, and one Santa's sleigh with four reindeer (Rudolph leading) that flies across the top of all three TVs in turn (left, middle, right) every 75 seconds | Nov 28 – Dec 31 |

**Switching the live theme:** set `THEME` in Render (Environment) to a pack id (`christmas`, `default`) and save; the service restarts, and the TVs pick the new look up on their next refresh (within `POLL_SECONDS`, 5 minutes by default) with no change in Yodeck. `THEME=auto` (the default when unset) uses whichever pack's dates cover today, so Christmas switches on by itself on Nov 28 and off after Dec 31. Setting `THEME` to a specific pack always wins over the calendar.

**Previewing or overriding one screen:** add `&theme=<id>` to that screen's URL (`/left?key=…&theme=default`). It takes priority over `THEME`, and it's the easy way to preview a pack on your own computer before turning it on. `/status?key=…` shows which pack is live.

**Making a new pack** (Thanksgiving, July 4th, a company event...): copy `src/themes/christmas.js` to a new file, change `id`, `name`, `dates` and the colours in `vars` (only the ones that differ from `default.js`; the colour roles are described at the top of that file), then add `require('./yourpack')` to the list in `src/themes/index.js`. `css` takes any extra styling (it loads after the board CSS), and `fx` is HTML for an overlay drawn above the board in 1920×1080 space (snow, lights, confetti). The board CSS only uses the variables, never raw colours, so a pack can't break the layout. Keep overlays light: signage players are small computers, so animate `opacity` and `transform` only and keep the element count to a few dozen.

**Effects across all three TVs:** Santa is driven by the server's clock, not by each TV's own timer. Each page asks `/<board>?clock=1` (a tiny JSON reply, no Zoho call) and every minute re-checks it, then draws its slice of one flight along a 3×1920 px wall (`data-leg` on `#fx` says which slice). A TV that can't reach the clock shows no Santa rather than an out-of-step one. A pack can add such a script with `js`.

The phone view (`/m`) is not themed; it always uses the default colours.

## Phone view

1. **Sign in:** scan the small QR code in the bottom-right corner of any office monitor. Each monitor has its own code, and it opens the phone view on that monitor's screen (Inside Sales, Pipeline or Operations); swipe from there to the others. The phone stays signed in until **midnight Eastern**, then shows "Sign in with the office QR code" until a code is scanned again.
2. **How it works:** the QR holds a short all-caps link (`/M/I/<L|M|R><token>`, matched case-insensitively) with a token made from `MOBILE_SECRET` and today's date. The letter picks the screen. All caps lets the QR use its compact alphanumeric mode. The token changes every day on its own, so yesterday's code (or a photo of it) stops working at midnight. Scanning sets a cookie that's only accepted on the day it was made. Nothing is stored on the server, so a restart doesn't sign anyone out.
3. **Off-site:** after scanning, the phone works anywhere. `ALLOWED_IPS` doesn't apply to `/m`, but Render's own inbound IP rules (Settings → Networking) apply to everything, so if those are on, phones only work on office Wi-Fi.
4. **Look and size:** CFES orange squares on the cards' near-black (an inverted code, about 8:1 contrast; iPhone Camera and Google Lens read these, some older scanner apps don't). 1.6 screen pixels per module, so the visible pattern is about 46 px on a 1080p screen, about 1.5 in square on a 70" TV, inside a thin CFES-green border; scan it from close up. It sits inside the bottom-right card's corner, 52 px in from the right edge and 44 px up from the bottom, so a TV that crops its edges doesn't cut it off. That card gets extra right padding so nothing sits under it. A longer `PUBLIC_URL` makes the code a little bigger.
5. **Printable codes:** `/m/qr?key=<DASH_KEY>` shows today's three codes large. They're only good until midnight.
6. **FLARE:** the orange FLARE button on the phone opens a grid of emoji (🔥 🎉 👏 🚀 💰 ☀️ ⚡ 🏆, plus the "clock guy" and "the crew" pictures). Pick one and it plays on all three TVs at once, whichever screen the phone is showing; the phone just shows a "Flare sent" notice. **The crew** is different: instead of playing on every TV at once, its four characters fly left to right across all three TVs in turn (Inside Sales, then Sales Pipeline, then Operations), as if the screens were one wall, growing as they go. On the Operations TV each one stops in the middle, swells until it fills the screen, then vanishes. It starts about 4.5 seconds after it's sent so every TV has picked it up, and the server tells each TV when to start, so the TVs' own clocks don't matter. A parade is a `parade` list in `CUSTOM`; its timing is `PARADE_*` in `src/flare.js`. **Holiday emoji** join the picker on their own (Eastern dates): Thanksgiving 🦃 🥧 🍂 🌽 for all of November, and Christmas 🎄 🎅 ❄️ 🎁 ⛄ 🦌 from November 1 through December 31; ❄️ falls from the top like snow instead of floating up. The seasons and their dates are `SEASONS` in `src/flare.js`. Only the emoji in the picker that day can be sent, so no typed text reaches the TVs. Picture flares are transparent PNGs in `public/flare/`, listed in `CUSTOM` in `src/flare.js` and served publicly at `/flare/<name>.png` (like the logo). Limits: one flare per phone every 4 seconds and 20 a minute per TV (a flare counts against all three). The TVs check for flares every 3 seconds (that check never calls Zoho), and flares live only in the server's memory for a minute. The emoji are drawn with Google's Noto Color Emoji font so TVs without an emoji font still show them.
7. **Home screen:** use a browser bookmark, not "Add to Home Screen". On iPhone a home-screen app keeps its own cookies, so it can't see the sign-in from scanning.
8. The phone view reads the same cached data as the boards and never calls Zoho.

## Yodeck setup

For each TV: **Add Media → Web Page**, URL `https://<service>.onrender.com/left?key=<DASH_KEY>` (or `/middle`, `/right`), then put it in that screen's playlist or show. No refresh setting is needed: the page updates itself.

## Local test

```
DEMO_FIXTURE=fixture.json DEMO_NOW=2026-11-08T22:00:00Z PORT=10777 node server.js
```
In fixture mode the phone view works without `MOBILE_SECRET` (a throwaway one is made up, and the QR on the boards signs you in). Fixture files are git-ignored. Never commit real Zoho data.
