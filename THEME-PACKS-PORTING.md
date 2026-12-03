# Adding theme packs to another app

This is the recipe used on the CFES office monitors (commit `11d7409`). It re-skins a server-rendered, dark-UI app by seasonal "packs" without touching layout or data. It assumes a Node app that builds HTML as strings (like `src/render.js` here). For another stack, the idea is identical: **colours become CSS variables, a pack is a set of variable values plus optional CSS and an overlay, and the server decides which pack is live.**

Reference implementation in this repo: `src/themes/` (`index.js`, `default.js`, `christmas.js`), plus the wiring in `src/render.js` and `server.js`.

## How it works

1. All colours in the app's CSS and inline styles are replaced by `var(--role)` (`--green`, `--card-b`, `--muted`...).
2. `default` pack = the app's current colours, so nothing changes visually.
3. Other packs override only the variables they change, and may add `css` (decorations) and `fx` (an animated overlay layer above the page).
4. The server picks a pack per request: `?theme=` in the URL, else the `THEME` env var, else `auto` (date-based).
5. The pack's `<style data-theme="id">` is sent with every refresh. If the page polls for updates, it compares the id and reloads when the pack changed, so a swap reaches open screens without anyone touching them.

## Step 1: Inventory the colours

List every distinct colour in the app (CSS and inline styles in JS), then give each a **role**, not a name. Group by what it means:

- accents (primary, secondary, warning) plus a lighter and darker variant of the primary
- `*-rgb` copies of any accent used inside `rgba()` (value like `113,166,43`)
- text levels (`text`, `text-2`, `muted`, `dim`)
- surfaces (`card-a`, `card-b`, `panel`, `page`, `stage`) and lines (`line`, `border`)
- `ink`: text on a bright fill, and halos behind chart numbers

Keep the roles stable; packs depend on them. `src/themes/default.js` documents the roles used here.

## Step 2: Create the theme folder

Copy these three files from this repo into the new app's `src/themes/`: `index.js`, `default.js`, `christmas.js`. Then edit:

- **`default.js`**: replace `vars` with the new app's current colours (one entry per role from step 1). Keep `css: ''` and `fx: ''`.
- **`christmas.js`**: keep the structure; change `vars` to suit the new app's roles. Delete any vars the new app has no role for. The lights and snow generators (`lights()`, `snow()`) work unchanged if the page is a fixed 1920x1080 stage (see step 5 for other layouts).
- **`index.js`**: requires `../metrics` only for `TZ` (the Eastern time zone name used for the auto dates). Replace that with `'America/New_York'` (or whatever the app uses) if there is no such module:

```js
const TZ = 'America/New_York';
```

A pack file exports:

```js
{ id, name, dates: { from: [m, d], to: [m, d] } /* optional, Eastern, inclusive, may wrap new year */,
  vars: { ... }, css: '...', fx: '<html>', js: '/* optional ES5 client script for the overlay */' }
```

`index.js` merges a pack's `vars` over the defaults, so a pack only lists what differs.

## Step 3: Convert the app's colours to variables

Write the variable block once in the page head (done by `themes.styleTag(pack)`, step 4), then replace literals. A throwaway script handles most of it. Save outside the repo, edit the `hex` map to the app's colours, and run `node convert.js path/to/render.js`:

```js
const fs = require('fs');
const f = process.argv[2];
let s = fs.readFileSync(f, 'utf8');
const hex = {            // literal -> role (lower case). EDIT THIS to the new app's colours.
  '#71a62b': 'green', '#8cc63f': 'green-hi', '#5a881c': 'green-lo', '#ffdb05': 'gold', '#f49c20': 'orange',
  '#eaeaea': 'text-2', '#a1a1a1': 'muted', '#474747': 'dim', '#333333': 'line', '#333': 'line',
  '#222222': 'card-a', '#1a1a1a': 'card-b', '#1d1d1d': 'ink', '#101010': 'page', '#141414': 'stage',
  '#ffffff': 'text', '#fff': 'text',
};
const rgb = { '113,166,43': 'green-rgb', '255,219,5': 'gold-rgb', '244,156,32': 'orange-rgb' }; // for rgba(r,g,b,a)
const out = s.split('\n').map((ln) => {
  // Skip lines where the literal is compared or exported rather than styled (see "Hand fixes").
  if (/=== '#/.test(ln)) return ln;
  ln = ln.replace(/rgba\((\d+,\d+,\d+),/g, (m, c) => rgb[c] ? `rgba(var(--${rgb[c]}),` : m);
  ln = ln.replace(/#[0-9a-fA-F]{3,6}\b/g, (m) => hex[m.toLowerCase()] ? `var(--${hex[m.toLowerCase()]})` : m);
  return ln;
});
fs.writeFileSync(f, out.join('\n'));
```

Review `git diff` afterwards. Then the **hand fixes** that bit us here:

- **Colours compared in JS** (`if (c === '#71a62b')`): the script skips these lines; style the output with `var()` but keep the comparison on the hex.
- **Colours that arrive as data** (e.g. chart colours returned by a metrics module): add a small map and wrap them where they are rendered:

  ```js
  const THEMED = { '#71a62b': 'var(--green)', '#ffdb05': 'var(--gold)' /* ... */ };
  const themed = (c) => THEMED[c] || c;
  ```
- **Surfaces with the same hex but different roles** (here `#1d1d1d` was both "ink" and a table-cell background): split into two roles by hand after the script.
- **Anything that must stay a fixed colour** (here the QR code card, whose SVG has the background baked in): put the literal back.
- **Shared code used by other pages** (here the phone view reuses a chart function): either give those pages the default variables (`themes.rootCss(themes.DEFAULT)` in their `<style>`) or leave the shared code literal. Otherwise they render with undefined variables.
- SVG attributes such as `fill="var(--text)"` work in current Chromium/Firefox/Safari; there is no need to convert them to `style`.

## Step 4: Wire it into the renderer

In the render module:

```js
const themes = require('./themes');

// Fragment (the part the page re-fetches): theme style first, then the content.
function renderBoard(board, metrics, sources, opts = {}) {
  const style = opts.bare ? '' : themes.styleTag(opts.theme || themes.DEFAULT);
  return style + renderBoardBody(board, metrics, sources, opts);   // your existing body renderer
}

// Full page:
function renderPage(/* ... */, opts = {}) {
  const theme = opts.theme || themes.DEFAULT;
  // <head>: after your base <style>, add:   ${themes.styleTag(theme)}
  // <body>: stage = renderBoard(..., { ...opts, bare: true })   (style is already in <head>)
  //         after the stage, add:           ${theme.fx ? `<div id="fx" aria-hidden="true">${theme.fx}</div>` : ''}
  // client script: replace a THEME_ID placeholder with theme.id (below)
}
```

Base CSS additions:

```css
#fx{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;overflow:hidden;pointer-events:none;z-index:10}
```

(Use the app's own stage size.) Client script changes: scale `#fx` with the same transform as the stage, and reload when the pack changes.

```js
var stage=document.getElementById('stage'), fx=document.getElementById('fx'), theme='THEME_ID';
function fit(){ var s=Math.min(innerWidth/1920,innerHeight/1080), l=((innerWidth-1920*s)/2)+'px', t=((innerHeight-1080*s)/2)+'px';
  [stage,fx].forEach(function(e){ if(!e)return; e.style.transform='scale('+s+')'; e.style.left=l; e.style.top=t; }); }
// in the poll's .then(function(html){ ... }):
var m=/^<style data-theme="([^"]*)"/.exec(html);
if(m && m[1]!==theme){ location.reload(); return; }
stage.innerHTML=html;
```

## Step 5: Wire it into the server

```js
const themes = require('./src/themes');
const THEME = String(process.env.THEME || 'auto').trim().toLowerCase();

// per page request:
const asked = String(url.searchParams.get('theme') || '').trim().toLowerCase();
const theme = themes.resolve(themes.known(asked) && asked ? asked : THEME, new Date());
const opts = { /* existing opts */, theme };

// optional: show the live pack in a status endpoint
theme: themes.resolve(THEME).id

// startup warning for typos
if (!themes.known(THEME)) console.warn(`unknown THEME "${THEME}"; using auto`);
```

The poll URL must carry the same query string as the page (`?theme=` included), or the fragment will come back in a different theme and trigger a reload loop. Here the client builds it from `location.search`, so this holds.

**Layouts that are not a fixed stage:** make `#fx` `position:fixed; inset:0` and drop the scaling lines; use `vw`/`vh` or percentages in `lights()`/`snow()` instead of the 1920 px coordinates.

## Step 6: Verify

1. **Default is unchanged.** Render the old code and the new code (default pack) against the same data, resolve `var(--x)` back to hex in the new output (using `default.js` vars, and `rgba(var(--x-rgb),` back to `rgba(r,g,b,`), strip the `<style data-theme>` tag, lower-case both, and diff. Expect identical output apart from the new `#fx` rule and client script. This caught every missed colour here.
2. **Look at every page** with `?theme=christmas`, and again with `?theme=default`, at the real screen size. Check text contrast on the changed surfaces, and that overlays do not cover numbers.
3. **Selection logic:** `resolve('auto', date)` for a day before, first day, last day (including 11 pm Eastern) and the day after the season; unknown ids fall back to auto; `known()` is case-insensitive.
4. No console errors; the fragment starts with `<style data-theme="…">`.

## Step 7: Document and ship

- Add `THEME` to the app's env var table and a short "Themes" section (see this repo's README: how to switch, preview with `?theme=`, make a new pack, and what is not themed).
- Do **not** add `THEME` to `render.yaml` with a fixed value: a blueprint sync could overwrite a value changed in the Render dashboard. Leave it unset (`auto`) and set it in the dashboard when you want to force a pack.
- Commit, push; Render auto-deploys. Confirm the live pack at the app's status endpoint or by loading a page.

## Operating it

| Want | Do |
| --- | --- |
| Christmas on and off by date | Nothing (`THEME` unset). Dates are in `christmas.js` (`dates`). |
| Force a pack now | Render → Environment → `THEME=christmas` (or `default`). Screens update within one poll interval. |
| Preview or override one screen | Add `&theme=<id>` to that screen's URL. |
| New season | Copy `christmas.js`, change `id`, `name`, `dates`, `vars`, `css`, `fx`; add it to the list in `src/themes/index.js`. |

**Effects that span several screens** (Santa in `christmas.js`): add a `?clock=1` JSON endpoint to the server (`{ now: Date.now() }`, behind the same auth as the pages; this repo has it next to the `?flares=` check), put `data-leg="<screen index>"` on `#fx`, and have the pack's `js` ask the clock, then position the element from `serverNow mod CYCLE`. All screens then draw the same animation phase. Include `theme.js` in the page's `<script>` (see `renderPage`).

Overlay guidance for signage players (small computers): animate only `opacity` and `transform`, keep to a few dozen elements, avoid emoji (fonts may be missing; use SVG or CSS shapes), and keep decorations out of the area where the text sits.
