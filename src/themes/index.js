'use strict';
// Theme packs: a pack re-skins all three TV boards (colours, plus optional extra CSS and an
// animated overlay) without touching the layout or the numbers.
//
// A pack is a module in this folder that exports:
//   id, name     the id is what you put in THEME or ?theme=
//   dates        optional { from: [month, day], to: [month, day] } (Eastern, inclusive; may wrap the
//                new year), used when THEME=auto
//   vars         colour variables that differ from default.js
//   css          optional extra CSS (decorations, overrides); it loads after the board CSS
//   fx           optional HTML for an overlay that sits above the board (snow, lights...). It is
//                scaled with the screen (1920x1080 space) and ignores clicks.
//   js           optional client script (ES5) for the overlay. #fx carries data-leg (0 left, 1 middle,
//                2 right) and /<board>?clock=1 returns the server's clock, so an effect can span the three
//                TVs in sync (see Santa in christmas.js).
// Add the file and list it in PACKS below; nothing else needs to change.
//
// Which pack is live: ?theme=<id> on the page URL (per screen, handy for previews), else the THEME
// environment variable, else "auto". "auto" picks the pack whose dates cover today, else default.

const DEFAULT = require('./default');
const PACKS = Object.fromEntries([DEFAULT, require('./christmas')].map((p) => [p.id, p]));

const { TZ } = require('../metrics');
const mdFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'numeric', day: 'numeric' });

function inDates(d, now) {
  const parts = Object.fromEntries(mdFmt.formatToParts(now).map((x) => [x.type, Number(x.value)]));
  const md = parts.month * 100 + parts.day;
  const a = d.from[0] * 100 + d.from[1], b = d.to[0] * 100 + d.to[1];
  return a <= b ? md >= a && md <= b : md >= a || md <= b;
}

// The pack for a requested id ('auto', a pack id, or anything else = auto).
function resolve(requested, now = new Date()) {
  const id = String(requested || 'auto').trim().toLowerCase();
  if (PACKS[id]) return PACKS[id];
  return Object.values(PACKS).find((p) => p.dates && inDates(p.dates, now)) || DEFAULT;
}

const known = (id) => id === 'auto' || Object.prototype.hasOwnProperty.call(PACKS, String(id).trim().toLowerCase());

// `:root{--green:...}` for a pack (its own vars over the defaults).
function rootCss(pack) {
  const vars = { ...DEFAULT.vars, ...pack.vars };
  return `:root{${Object.entries(vars).map(([k, v]) => `--${k}:${v}`).join(';')}}`;
}

// The <style> element that carries a pack's colours and decorations. It is also sent with every
// board refresh, so changing the pack takes effect on the next refresh, without touching the TVs.
const styleTag = (pack) => `<style data-theme="${pack.id}">${rootCss(pack)}${pack.css || ''}</style>`;

module.exports = { PACKS, DEFAULT, resolve, known, rootCss, styleTag };
