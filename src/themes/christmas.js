'use strict';
// Christmas: pine green and holiday red on a deep evergreen black, a candy-cane strip across the
// top, a string of twinkling lights, a holly sprig by the title and a light snowfall.
// Orange (the "warning / in" colour) becomes red; the brand green becomes pine.

// Small repeatable "random" so the snow looks scattered but is the same on every load.
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// String of lights: swags of wire along the top, two bulbs per swag. Each bulb sits in one of three
// twinkle groups so they don't all dim together. Only opacity animates, which is cheap for signage players.
function lights() {
  const W = 1920, SEG = 120, Y0 = 12, SAG = 9;
  const COLORS = ['#ff4d55', '#ffd54a', '#3ddc84', '#fff3d6', '#5bb8ff'];
  let wire = `M0,${Y0}`;
  let bulbs = '';
  let k = 0;
  for (let x0 = 0; x0 < W; x0 += SEG) {
    wire += ` Q${x0 + SEG / 2},${Y0 + 2 * SAG} ${x0 + SEG},${Y0}`;
    for (const t of [0.25, 0.75]) {
      const x = x0 + SEG * t, y = Y0 + 4 * SAG * t * (1 - t);
      const c = k % COLORS.length;
      bulbs += `<g class="tw t${k % 3}"><rect x="${(x - 2.5).toFixed(1)}" y="${(y - 1).toFixed(1)}" width="5" height="4" rx="1" fill="#1d2b23"/>`
        + `<circle cx="${x.toFixed(1)}" cy="${(y + 9).toFixed(1)}" r="12" fill="url(#lg${c})"/>`
        + `<ellipse cx="${x.toFixed(1)}" cy="${(y + 8).toFixed(1)}" rx="4.4" ry="6.2" fill="${COLORS[c]}"/></g>`;
      k++;
    }
  }
  const defs = COLORS.map((c, i) => `<radialGradient id="lg${i}"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('');
  return `<svg class="lights" width="${W}" height="48" viewBox="0 0 ${W} 48"><defs>${defs}</defs><path d="${wire}" fill="none" stroke="#12251b" stroke-width="2.5"/>${bulbs}</svg>`;
}

// Snow: small dots drifting down. Negative delays so the screen is already snowing when it loads.
function snow(n = 34) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const size = 3 + rnd() * 4;
    const dur = 16 + rnd() * 18;
    out += `<i style="left:${(rnd() * 1900).toFixed(0)}px;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;opacity:${(0.35 + rnd() * 0.45).toFixed(2)};animation-duration:${dur.toFixed(1)}s;animation-delay:-${(rnd() * dur).toFixed(1)}s;--dx:${(rnd() * 120 - 60).toFixed(0)}px"></i>`;
  }
  return out;
}

// Holly sprig after the board title (inline SVG as a CSS background; # is %23).
const HOLLY = "data:image/svg+xml,"
  + "%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='52' viewBox='0 0 72 52'%3E"
  + "%3Cpath d='M36 34 C30 34 20 32 16 26 C11 28 6 24 5 18 C11 19 14 15 12 10 C17 12 22 11 24 6 C28 12 33 18 36 34Z' fill='%232e9d57'/%3E"
  + "%3Cpath d='M36 34 C42 34 52 32 56 26 C61 28 66 24 67 18 C61 19 58 15 60 10 C55 12 50 11 48 6 C44 12 39 18 36 34Z' fill='%231f7a42'/%3E"
  + "%3Ccircle cx='30' cy='38' r='6.5' fill='%23ff5159'/%3E%3Ccircle cx='42' cy='39' r='6.5' fill='%23e03a42'/%3E%3Ccircle cx='36' cy='31' r='6.5' fill='%23ff5159'/%3E"
  + "%3Ccircle cx='28.5' cy='36' r='1.8' fill='%23ffd0d0'/%3E%3Ccircle cx='34.5' cy='29' r='1.8' fill='%23ffd0d0'/%3E%3Ccircle cx='40.5' cy='37' r='1.8' fill='%23ffd0d0'/%3E%3C/svg%3E";

module.exports = {
  id: 'christmas',
  name: 'Christmas',
  dates: { from: [11, 28], to: [12, 31] },
  vars: {
    green: '#2e9d57', 'green-rgb': '46,157,87',
    'green-hi': '#4cc27a', 'green-hi-rgb': '76,194,122',
    'green-lo': '#1f7a42', 'green-dk': '#1b4a2d',
    gold: '#ffd54a', 'gold-rgb': '255,213,74',
    orange: '#ff5159', 'orange-rgb': '255,81,89',
    text: '#ffffff', 'text-2': '#eef6f0', 'text-2-rgb': '238,246,240', muted: '#a3bbab', dim: '#5b7567',
    line: '#2b4636', 'line-2': '#264030', border: '#2c4a38',
    'card-a': '#1c2e24', 'card-b': '#14211a',
    panel: '#16251c', 'panel-2': '#1d3126', ink: '#0d1812',
    page: '#0a120e',
    stage: 'radial-gradient(1400px 420px at 50% -8%,rgba(46,157,87,.22),transparent 70%),linear-gradient(180deg,#0f1c15,#0a130e)',
  },
  css: `
/* Candy-cane strip, with room under it for the lights. */
#stage::before{height:9px;background:repeating-linear-gradient(-45deg,#e03a42 0 11px,#ffffff 11px 22px)}
header{padding-top:26px}
h1::after{content:'';display:inline-block;width:72px;height:52px;margin-left:18px;vertical-align:-8px;background:url("${HOLLY}") no-repeat center/contain}
/* Overlay: lights and snow, above the board, ignoring clicks. */
#fx .lights{position:absolute;left:0;top:0}
#fx .tw{animation:xmas-tw 2.6s ease-in-out infinite}
#fx .tw.t1{animation-delay:-.9s}
#fx .tw.t2{animation-delay:-1.7s}
@keyframes xmas-tw{0%,100%{opacity:1}50%{opacity:.35}}
#fx i{position:absolute;top:-12px;border-radius:50%;background:#fff;animation:xmas-fall linear infinite;will-change:transform}
@keyframes xmas-fall{from{transform:translate3d(0,0,0)}to{transform:translate3d(var(--dx),1110px,0)}}
`,
  fx: lights() + snow(),
};
