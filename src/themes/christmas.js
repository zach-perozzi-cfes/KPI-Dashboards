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

// Santa's sleigh and four reindeer (Rudolph in front), flat shapes facing right. It crosses the screen
// every so often (see the CSS) and the reindeer bob as they fly. The pieces are drawn once and reused.
function santa() {
  const deer = '<g id="xrd">'
    + '<g stroke="#6b4125" stroke-width="3.2" stroke-linecap="round" fill="none"><path d="M36 31 L50 38 M31 32 L43 43 M10 31 L-3 37 M15 32 L3 42"/></g>'
    + '<ellipse cx="22" cy="26" rx="18" ry="9" fill="#8a5a35"/><ellipse cx="22" cy="31" rx="13" ry="4" fill="#b98a5c"/>'
    + '<path d="M32 24 L45 11" stroke="#8a5a35" stroke-width="7" stroke-linecap="round"/>'
    + '<ellipse cx="49" cy="10" rx="7.5" ry="5" fill="#8a5a35" transform="rotate(12 49 10)"/>'
    + '<circle cx="4" cy="23" r="3" fill="#f2e6d0"/><circle cx="50" cy="8" r="1.1" fill="#1b1b1b"/>'
    + '<path d="M46 6 L43 -5 M43 -5 L38 -7 M43.5 -1 L48 -5 M50 5 L50 -4 M50 -4 L55 -6" stroke="#d8b585" stroke-width="2" stroke-linecap="round" fill="none"/>'
    + '</g>';
  const sleigh = '<g>'
    + '<path d="M4 54 Q-8 54 -5 43 M4 54 L98 54 Q111 54 108 41" fill="none" stroke="#e0b64a" stroke-width="3.2" stroke-linecap="round"/>'
    + '<path d="M16 54 L16 44 M86 54 L86 44" stroke="#e0b64a" stroke-width="2.4"/>'
    + '<path d="M8 47 Q3 31 15 25 L58 25 Q86 24 104 8 Q109 31 97 47 Z" fill="#d6262f"/>'
    + '<path d="M13 27 L58 27 Q86 26 103 11" fill="none" stroke="#e0b64a" stroke-width="2.4"/>'
    + '<ellipse cx="80" cy="19" rx="13" ry="12" fill="#7a5a2a"/><path d="M71 11 Q80 5 89 11" fill="none" stroke="#5c421d" stroke-width="2"/>'
    + '<rect x="74" y="14" width="10" height="9" rx="1.5" fill="#3ddc84"/><path d="M79 14 V23 M74 18.5 H84" stroke="#ffd54a" stroke-width="1.6"/>'
    + '<ellipse cx="42" cy="18" rx="13" ry="11" fill="#e8353e"/>'
    + '<circle cx="46" cy="3" r="6.5" fill="#f3c9a6"/><ellipse cx="47.5" cy="8" rx="6" ry="4.5" fill="#fff"/>'
    + '<path d="M39 2 Q44 -13 56 -6 L53 1 Z" fill="#e8353e"/><rect x="39" y="0" width="16" height="3.4" rx="1.7" fill="#fff"/><circle cx="57" cy="-6" r="3" fill="#fff"/>'
    + '<path d="M52 17 L66 20" stroke="#e8353e" stroke-width="5" stroke-linecap="round"/></g>';
  const team = [0, 1, 2, 3].map((i) => {
    const x = 128 + i * 72, y = i % 2 ? 6 : 12;
    return `<g transform="translate(${x} ${y})"><use href="#xrd" class="bob b${i % 2}"/>${i === 3 ? '<circle class="nose" cx="56" cy="11" r="3.6" fill="#ff3b3b"/><circle class="nose" cx="56" cy="11" r="9" fill="url(#xnose)"/>' : ''}</g>`;
  }).join('');
  return '<svg class="santa" width="440" height="92" viewBox="-12 -16 440 92"><defs>' + deer
    + '<radialGradient id="xnose"><stop offset="0" stop-color="#ff3b3b" stop-opacity=".7"/><stop offset="1" stop-color="#ff3b3b" stop-opacity="0"/></radialGradient></defs>'
    + '<path d="M96 22 Q200 14 392 26" fill="none" stroke="#f2e6d0" stroke-width="1.2" opacity=".8"/>'
    + team + '<g transform="translate(0 6)">' + sleigh + '</g></svg>';
}

// Holly sprig after the board title (inline SVG as a CSS background; # is %23).
const HOLLY = "data:image/svg+xml,"
  + "%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='52' viewBox='0 0 72 52'%3E"
  + "%3Cpath d='M36 34 C30 34 20 32 16 26 C11 28 6 24 5 18 C11 19 14 15 12 10 C17 12 22 11 24 6 C28 12 33 18 36 34Z' fill='%232e9d57'/%3E"
  + "%3Cpath d='M36 34 C42 34 52 32 56 26 C61 28 66 24 67 18 C61 19 58 15 60 10 C55 12 50 11 48 6 C44 12 39 18 36 34Z' fill='%231f7a42'/%3E"
  + "%3Ccircle cx='30' cy='38' r='6.5' fill='%23ff5159'/%3E%3Ccircle cx='42' cy='39' r='6.5' fill='%23e03a42'/%3E%3Ccircle cx='36' cy='31' r='6.5' fill='%23ff5159'/%3E"
  + "%3Ccircle cx='28.5' cy='36' r='1.8' fill='%23ffd0d0'/%3E%3Ccircle cx='34.5' cy='29' r='1.8' fill='%23ffd0d0'/%3E%3Ccircle cx='40.5' cy='37' r='1.8' fill='%23ffd0d0'/%3E%3C/svg%3E";

// Santa's flight (client script, ES5). The three TVs are one wall of 3 x 1920px; Santa flies along it at a steady
// speed once every CYCLE, then rests. Every TV asks the server for its clock (/left?clock=1, never Zoho),
// works out where in the cycle it is, and draws the part of the wall it covers (data-leg: 0 left, 1 middle, 2 right).
// If a TV can't reach the clock, it shows no Santa rather than an out-of-step one.
const SANTA_JS = `
(function(){
  var el=document.querySelector('#fx .santa'),fx=document.getElementById('fx');
  if(!el||!fx||!el.animate)return;
  var leg=Number(fx.getAttribute('data-leg'))||0,W=1920,FROM=-470,TO=3*W,SPEED=240,CYCLE=75000;
  var T=(TO-FROM)/SPEED*1000,x=function(wall){return wall-leg*W;};
  var anim=el.animate([
    {transform:'translate3d('+x(FROM)+'px,16px,0)',offset:0},
    {transform:'translate3d('+x((FROM+TO)/2)+'px,-6px,0)',offset:T/2/CYCLE},
    {transform:'translate3d('+x(TO)+'px,16px,0)',offset:T/CYCLE},
    {transform:'translate3d('+x(FROM)+'px,16px,0)',offset:T/CYCLE+.0001},
    {transform:'translate3d('+x(FROM)+'px,16px,0)',offset:1}
  ],{duration:CYCLE,iterations:Infinity,easing:'linear'});
  anim.pause();
  var url=location.pathname+(location.search?location.search+'&':'?')+'clock=1',started=false;
  function sync(){
    var t0=Date.now();
    fetch(url,{cache:'no-store',credentials:'same-origin'}).then(function(r){return r.ok?r.json():null;}).then(function(j){
      var t1=Date.now();
      if(!j||t1-t0>400){setTimeout(sync,started?60000:5000);return;}
      var want=(j.now+(t1-t0)/2+(Date.now()-t1))%CYCLE,have=(anim.currentTime||0)%CYCLE;
      var d=Math.abs(want-have);if(d>CYCLE/2)d=CYCLE-d;
      if(!started||d>60){anim.currentTime=want;}
      if(!started){started=true;anim.play();}
      setTimeout(sync,60000);
    }).catch(function(){setTimeout(sync,started?60000:5000);});
  }
  sync();
})();`;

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
/* Santa: ONE sleigh flies across all three TVs in turn. Its position comes from the server clock (see SANTA_JS), so
   each TV just draws its slice of the flight; until the clock is known he stays parked off-screen. */
#fx .santa{position:absolute;left:0;top:30px;transform:translate3d(-3000px,0,0);will-change:transform}
#fx .bob{animation:xmas-bob .55s ease-in-out infinite alternate}
#fx .bob.b1{animation-delay:-.27s}
@keyframes xmas-bob{from{transform:translateY(-2.5px)}to{transform:translateY(2.5px)}}
#fx .nose{animation:xmas-nose 1.4s ease-in-out infinite alternate}
@keyframes xmas-nose{from{opacity:.65}to{opacity:1}}
#fx i{position:absolute;top:-12px;border-radius:50%;background:#fff;animation:xmas-fall linear infinite;will-change:transform}
@keyframes xmas-fall{from{transform:translate3d(0,0,0)}to{transform:translate3d(var(--dx),1110px,0)}}
`,
  fx: lights() + snow() + santa(),
  js: SANTA_JS,
};
