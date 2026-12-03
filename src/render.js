'use strict';
// Server-side HTML for the three 1920x1080 monitor boards. Colours are CSS variables set by the active
// theme pack (src/themes); the default pack is the CFES brand: green #71a62b, yellow #ffdb05,
// orange #f49c20 on near-black, with a green-to-orange gradient accent; Inter).

const { addDays } = require('./metrics');
const { maxGapHours } = require('./schedule');
const { MONTHS, DAYS, esc, sum, md, dnum, money, delta, dayTimeFmt } = require('./format');
const flare = require('./flare');
const themes = require('./themes');

// Chart colours come from metrics.js as brand hex (department colours); route them through the
// theme so a pack can recolour them. Anything else (the mid grey for other departments) stays as is.
const THEMED = { '#71a62b': 'var(--green)', '#ffdb05': 'var(--gold)', '#f49c20': 'var(--orange)', '#eaeaea': 'var(--text-2)' };
const themed = (c) => THEMED[c] || c;

const BOARDS = {
  left: { title: 'Inside Sales', sources: ['leads', 'calls', 'activities', 'meetings', 'apptSat'], system: 'Zoho CRM' },
  middle: { title: 'Sales Pipeline', sources: ['openDeals', 'wonDeals', 'newDeals'], system: 'Zoho CRM Deals' },
  right: { title: 'Operations', sources: ['projects', 'tasksDesign', 'tasksPermit', 'tasksInstall', 'tickets'], system: 'Zoho Projects + Desk' },
};

// How current a board's data is (shared with the phone view). fetched = the oldest last pull of
// its sources; stale = older than the longest gap between scheduled pulls plus an hour.
function boardFreshness(board, sources) {
  const b = BOARDS[board];
  const fetched = b.sources.map((k) => sources[k] && sources[k].fetchedAt).filter(Boolean).sort()[0];
  const failing = b.sources.filter((k) => sources[k] && sources[k].error);
  const stale = fetched && Date.now() - new Date(fetched).getTime() > (maxGapHours() + 1) * 3600 * 1000;
  return { fetched, failing, stale };
}

// Inter for text; Verdana if Google Fonts can't load.
const FONTS = '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">';

const CSS = `
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--page);overflow:hidden}
body{font-family:Inter,Verdana,sans-serif;color:var(--text);-webkit-font-smoothing:antialiased}
/* Plain near-black, with the green-to-orange strip across the top. */
#fx{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;overflow:hidden;pointer-events:none;z-index:10}
#stage{width:1920px;height:1080px;transform-origin:0 0;position:absolute;left:0;top:0;display:flex;flex-direction:column;
  background:var(--stage)}
#stage::before{content:'';position:absolute;left:0;right:0;top:0;height:4px;background:linear-gradient(90deg,var(--green),var(--gold) 65%,var(--orange))}
header{height:88px;padding:10px 40px 0;display:flex;align-items:center;gap:32px;flex-shrink:0}
.ht{flex-grow:1;display:flex;flex-direction:column;gap:6px;min-width:0}
h1{margin:0;font-size:52px;font-weight:800;letter-spacing:-.02em;line-height:1.05}
.hr{display:flex;flex-direction:column;align-items:flex-end;gap:6px}
main{flex-grow:1;padding:12px 40px 32px;display:flex;flex-direction:column;gap:24px;min-height:0}
/* Cards: dark gradient, hairline border, green-to-orange top edge. */
.card{position:relative;background:linear-gradient(180deg,var(--card-a),var(--card-b));border:1px solid var(--border);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.card::before{content:'';position:absolute;inset:-1px;border-radius:inherit;border-top:2px solid transparent;background:linear-gradient(90deg,var(--green),var(--orange)) border-box;-webkit-mask:linear-gradient(#000 0 0) padding-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;opacity:.9;pointer-events:none}
.lbl{font-size:24px;color:var(--text-2);margin:0;font-weight:700}
h2.lbl{font-size:28px;letter-spacing:-.01em}
.sub{font-size:15px;color:var(--muted);margin:0}
.up{color:var(--green);font-weight:700}.dn{color:var(--orange);font-weight:700}.flat{color:var(--muted);font-weight:700}
.warn{color:var(--orange);font-weight:700}
/* Top row on Inside Sales and Pipeline: label + 213px cards, the same as Operations' first
   row, so the card edges line up across neighbouring monitors. */
.sec{display:flex;flex-direction:column;gap:10px;flex-shrink:0}
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;height:213px;flex-shrink:0}
.kpi{padding:24px 28px;display:flex;flex-direction:column;justify-content:space-between}
.big{font-size:84px;line-height:1;font-weight:800;letter-spacing:-.03em;margin:0}
.green{background:linear-gradient(160deg,rgba(var(--green-rgb),.34),rgba(var(--green-rgb),.06) 70%),var(--card-b);border-color:rgba(var(--green-rgb),.55)}
.green::before{background:var(--green) border-box;opacity:1}
.green .big{color:var(--green-hi)}
.gold{background:linear-gradient(160deg,rgba(var(--gold-rgb),.26),rgba(var(--orange-rgb),.06) 70%),var(--card-b);border-color:rgba(var(--orange-rgb),.55)}
.gold::before{background:linear-gradient(90deg,var(--gold),var(--orange)) border-box;opacity:1}
.gold .big{color:var(--gold)}
.panel{padding:24px 28px;display:flex;flex-direction:column;gap:14px;min-height:0}
.ph{display:flex;align-items:center;gap:24px}
.ph h2{flex-grow:1}
.key{display:flex;align-items:center;gap:8px;font-size:15px;color:var(--text-2)}
.sw{width:14px;height:14px;border-radius:3px;display:inline-block}
.mood{font-family:'Noto Color Emoji','Apple Color Emoji','Segoe UI Emoji',sans-serif;font-size:17px;margin-left:5px;line-height:1}
/* Weekly goal badge: brand-gradient number with a soft glow, inside a gradient-edged pill. */
.goal{display:flex;align-items:center;gap:9px;margin:-6px -5px -6px 0;padding:1px 19px 1px 11px;border-radius:10px;line-height:1;
  background:linear-gradient(var(--card-b),var(--card-b)) padding-box,linear-gradient(90deg,var(--green),var(--gold) 60%,var(--orange)) border-box;border:2px solid transparent;
  box-shadow:0 0 18px rgba(var(--gold-rgb),.28)}
.goal i{font-style:normal;font-size:11px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--muted);max-width:52px;line-height:1.15}
.goal b{font-size:32px;font-weight:900;letter-spacing:-.02em;background:linear-gradient(180deg,var(--text),var(--gold) 55%,var(--orange));-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 8px rgba(var(--gold-rgb),.45))}
.ph.lgkey{gap:26px}
.ph.lgkey h2,.ph.lgkey .key{white-space:nowrap}
.ph.lgkey .key{font-size:20px;gap:9px}
.ph.lgkey .sw{width:18px;height:18px;border-radius:4px}
.mx{position:relative;z-index:0;display:grid;grid-template-columns:minmax(0,1fr) repeat(5,92px) 72px;gap:6px 8px;align-items:center}
.mx .today{position:absolute;z-index:-1;grid-row:1 / -1;inset:-5px -5px;border:2px solid var(--gold);border-radius:9px;background:rgba(var(--gold-rgb),0.07)}
.mh{text-align:center;font-size:15px;color:var(--text-2);font-weight:700;white-space:nowrap;padding:3px 0}
.mr{color:var(--text-2);font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mc{display:flex;align-items:center;justify-content:center;border-radius:6px;font-weight:700;font-size:18px}
.mt{text-align:center;font-weight:700;font-size:18px;white-space:nowrap}
/* Total column: its own tinted band with bigger numbers, so each rep's week total stands out. */
.mx .totband{position:absolute;z-index:-1;grid-row:1 / -1;inset:-5px -5px;border:2px solid rgba(var(--green-hi-rgb),.6);border-radius:9px;background:rgba(var(--green-rgb),.16)}
.mh.tot{color:var(--green-hi)}
/* Per day row: outlined across the day and Total columns, like the column bands. */
.mx .dayband{position:absolute;z-index:-1;grid-column:2 / -1;inset:-5px -5px;border:2px solid rgba(var(--text-2-rgb),.45);border-radius:9px;background:rgba(255,255,255,.04)}
.mt.tot{font-size:22px;font-weight:800;color:var(--text)}
.mt.tot.all{color:var(--green-hi);font-size:24px}
.g{background:var(--green)}.y{background:var(--gold)}.o{background:var(--orange)}.l{background:var(--text-2)}
.vg{background:linear-gradient(180deg,var(--green),var(--green-lo))}
.vo{background:linear-gradient(180deg,var(--gold),var(--orange))}
.cols{flex-grow:1;display:grid;gap:40px;align-items:end;border-bottom:1px solid var(--line);padding:0 24px}
.col{display:flex;flex-direction:column;justify-content:flex-end}
.num{font-size:18px;font-weight:700;text-align:center;margin:0 0 6px}
.xl{display:grid;gap:40px;padding:0 24px}
.xl p{margin:0;font-size:15px;color:var(--muted);text-align:center}
.hb{display:grid;align-items:center;font-size:16px}
.hb .bar{height:18px;border-radius:3px}
.r{text-align:right;font-weight:700}
.fnl{flex-grow:1;min-height:0;display:flex;flex-direction:column;font-size:16px}
.fr{flex:1 1 0;min-height:0;display:grid;grid-template-columns:220px minmax(0,1fr) 270px;gap:0 20px;align-items:center}
.fr.h{flex:0 0 auto}
.fnum{align-self:stretch;display:grid;grid-template-columns:repeat(3,1fr);align-items:center;border:1px solid var(--line);border-top:0;background:var(--panel)}
.fnum>span{align-self:stretch;display:flex;align-items:center;justify-content:center;padding:0 8px}
.fnum>span+span{border-left:1px solid var(--line-2)}
.fr.h .fnum{border-top:1px solid var(--line);border-radius:8px 8px 0 0;background:var(--panel-2)}
.fr.h .fnum>span{padding:8px}
.fr:last-child .fnum{border-radius:0 0 8px 8px}
.fn{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fh{font-size:13px;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.08em}
.ft{position:relative;height:20px}
.fbl,.fbs{position:absolute;left:0;border-radius:3px}
.fbl{top:0;height:20px;background:rgba(var(--green-rgb),.32);border:1px solid rgba(var(--green-hi-rgb),.6)}
.fbs{top:5px;height:10px;background:var(--green-hi)}
.fbl.o{background:rgba(var(--text-2-rgb),.12);border-color:rgba(var(--text-2-rgb),.4)}.fbs.o{background:var(--text-2)}
table{width:100%;border-collapse:collapse;font-size:18px}
th,td{padding:12px 0;text-align:right}
th:first-child{text-align:left;font-weight:400;color:var(--text-2)}
thead th{color:var(--muted);font-size:15px;font-weight:400;padding-top:0}
tbody tr{border-top:1px solid var(--line)}
tr.now{color:var(--gold);font-weight:700}tr.now th{color:var(--gold);font-weight:700}
.empty{flex-grow:1;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:22px;text-align:center;padding:24px}
.tiles{display:flex;flex-direction:column;gap:16px;flex:1 1 0;min-height:0}
.trow{display:grid;grid-template-rows:auto minmax(0,1fr);gap:10px 20px;flex:1 1 0;min-height:0}
.grp{font-size:15px;letter-spacing:.22em;text-transform:uppercase;color:var(--muted);margin:0;font-weight:600;padding-bottom:2px;display:flex;align-items:center;gap:12px}
.grp i{width:8px;height:8px;border-radius:50%;display:inline-block}
.tile{padding:16px 22px;display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:6px 24px;min-height:0}
.tile .lbl{grid-column:1 / -1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tile .tl{display:flex;flex-direction:column;justify-content:flex-end;gap:8px}
.tile .tr{display:flex;flex-direction:column;gap:5px;min-height:0}
.tile .big{font-size:80px}
.flow{padding:16px 22px;display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:6px 24px;min-height:0}
.flow .lbl{grid-column:1 / -1}
.fl{display:grid;grid-template-columns:auto auto;align-content:center;align-items:center;gap:10px 14px}
.fm{display:contents}
.fl>.sub{grid-column:1 / -1}
.fm .n{font-size:52px;font-weight:700;line-height:1;min-width:1.3em;text-align:center;font-variant-numeric:tabular-nums}
.fm .t{display:flex;flex-direction:column;gap:3px;font-size:14px;color:var(--muted);white-space:nowrap}
.fm .t b{font-size:16px}
.fc{min-height:0;position:relative}
.fc svg{position:absolute;inset:0;width:100%;height:100%}
.spark{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:minmax(0,1fr);gap:6px;align-items:end;height:48px;border-bottom:1px solid var(--line)}
.tile .spark{height:auto;flex:1 1 0;min-height:36px}
.spark div{border-radius:3px 3px 0 0}
.pw{background:var(--dim)}
.wkn{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;font-size:12px;color:var(--muted);text-align:center}
.wkn span:last-child{color:var(--text);font-weight:700}
/* Tucked inside the bottom-right card's corner, well clear of the screen edge (TVs can crop
   the outer pixels). That card gets extra right padding so nothing sits under the code. */
.qr{position:absolute;right:52px;bottom:44px;line-height:0;padding:4px;border:2px solid var(--green);border-radius:6px;background:#1a1a1a}
.qr svg{display:block}
.qr::before{content:'SCAN';position:absolute;left:-10px;right:-10px;bottom:100%;margin-bottom:6px;text-align:center;font-size:14px;line-height:1;font-weight:700;letter-spacing:.22em;text-indent:.22em;color:var(--green)}
.hasqr>section:last-child>.card:last-child{padding-right:128px}
`;

function header(board, sources) {
  const { fetched, failing, stale } = boardFreshness(board, sources);
  // Shown only when something is wrong; normally the header is just the board name.
  const status = !fetched ? 'waiting for first sync'
    : (failing.length || stale) ? `<span class="warn">refresh delayed</span> · updated ${dayTimeFmt.format(new Date(fetched))}` : '';
  return `<header><div class="ht"><h1>${esc(BOARDS[board].title)}</h1></div>
${status ? `<div class="hr"><p class="sub">${status}</p></div>` : ''}</header>`;
}

// Today's phone sign-in code for this screen, tiny in the bottom-right corner (see src/session.js).
// Changes at midnight; the page's poll picks it up.
function qrBlock(svg) {
  return svg ? `<div class="qr">${svg}</div>` : '';
}

// "▼ 23 vs last week", without last week's count in brackets.
const short = (d) => d.replace(/ \(\d+\)$/, '');
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '–');

function waiting(msg = 'Waiting for Zoho data…') { return `<div class="card empty">${esc(msg)}</div>`; }

// Lead source vs appointments sat (Inside Sales board): per source, a pale bar for last month's
// leads with a solid bar for its sat appointments drawn over it on the same scale, so the gap
// between them is the drop-off. A source can sit more than it got new leads (appointments from
// older leads), so the sat bar can run past the lead bar; its rate then shows as "–".
function funnelRows(f) {
  const mx = Math.max(1, ...f.rows.flatMap((x) => [x.leads, x.sat]));
  const overall = f.leads ? f.sat / f.leads : 0;
  const w = (n) => `${((n / mx) * 100).toFixed(1)}%`;
  const head = '<div class="fr h"><span></span><span></span><div class="fnum"><span class="fh">Leads</span><span class="fh">Sat</span><span class="fh">Sat rate</span></div></div>';
  const rows = f.rows.map((x) => {
    const rate = x.leads && x.sat <= x.leads ? x.sat / x.leads : null;
    const rateTxt = rate == null ? '–' : pct(x.sat, x.leads);
    const rateCol = rate == null ? 'var(--muted)' : rate >= overall ? 'var(--green-hi)' : 'var(--text-2)';
    return `<div class="fr"><span class="fn" style="color:${x.other ? 'var(--muted)' : 'var(--text-2)'}">${esc(x.name)}</span>`
      + `<div class="ft">${x.leads ? `<div class="fbl${x.other ? ' o' : ''}" style="width:${w(x.leads)}"></div>` : ''}${x.sat ? `<div class="fbs${x.other ? ' o' : ''}" style="width:${w(x.sat)}"></div>` : ''}</div>`
      + `<div class="fnum"><span class="r">${x.leads}</span><span class="r">${x.sat}</span><span class="r" style="color:${rateCol}">${rateTxt}</span></div></div>`;
  }).join('');
  return `<div class="fnl">${head}${rows}</div>`;
}

// ---------------- LEFT: Inside Sales ----------------
function salesBoard(s, win) {
  if (!s) return waiting();
  const [, , l2, l3] = s.leadsWk; const [, , a2, a3] = s.actWk || [null, null, null, null]; const [, , m2, m3] = s.mtgWk;
  const kpis = `<div class="sec"><p class="grp"><i style="background:var(--green)"></i>This week</p><section class="kpis">
<div class="card kpi"><p class="lbl">Leads created</p><p class="big">${l3}</p><p class="sub">${short(delta(l3, l2))}</p></div>
<div class="card kpi"><p class="lbl">Activities closed</p><p class="big">${a3 == null ? '–' : a3}</p><p class="sub">${a3 == null ? '&nbsp;' : short(delta(a3, a2))}</p></div>
<div class="card kpi"><p class="lbl">Meetings · this week</p><p class="big">${m3}</p><p class="sub">${short(delta(m3, m2))}</p></div>
<div class="card kpi green"><p class="lbl">Meetings · next week</p><p class="big">${s.nextTotal}</p><p class="sub">&nbsp;</p></div>
</section></div>`;

  // Tallest bar + its number label must fit the 340px chart row (header, gaps, day labels): ~170px.
  const plotH = 170;
  const cMax = Math.max(1, ...s.callDays.map((d) => d.out + d.inb));
  const callCols = s.callDays.map((d) => {
    const ho = Math.round((d.out / cMax) * plotH), hi = Math.round((d.inb / cMax) * plotH);
    return `<div class="col"><p class="num">${d.out + d.inb}</p>${hi ? `<div class="y" style="height:${hi}px;border-radius:4px 4px 0 0"></div>` : ''}${ho ? `<div class="vg" style="height:${ho}px;${hi ? '' : 'border-radius:4px 4px 0 0'}"></div>` : ''}</div>`;
  }).join('');
  // This week's meetings as a rep x day grid, cells shaded by count. A yellow band marks
  // today and days already past are faded. Up to six rows; past that, the reps with the
  // fewest meetings fold into "Other".
  const g = s.mtgGrid;
  const MAX_REPS = 6;
  let reps = g.reps.map((r, i) => ({ ...r, idx: [i] }));
  if (reps.length > MAX_REPS) {
    const rest = reps.slice(MAX_REPS - 1);
    reps = [...reps.slice(0, MAX_REPS - 1), { name: `Other (${rest.length})`, n: sum(rest.map((r) => r.n)), idx: rest.flatMap((r) => r.idx), other: true }];
  }
  const repCells = reps.map((r) => g.days.map((d) => sum(r.idx.map((i) => d.byRep[i] || 0))));
  const cMaxM = Math.max(1, ...repCells.flat());
  const past = (i) => g.todayIdx >= 0 && i < g.todayIdx;
  const isToday = (i) => i === g.todayIdx;
  // Per-day mood: high at or above the daily share of the weekly goal (goal / 5 weekdays, rounded up),
  // medium from half of that, low below. 😴 low, 😐 medium, 🤑 high.
  const dayHigh = Math.ceil(g.goal / 5), dayMid = Math.ceil(dayHigh / 2);
  const mood = (n) => (n >= dayHigh ? '🤑' : n >= dayMid ? '😐' : '😴');
  const fade = (i) => (past(i) ? ';opacity:.3' : '');
  const cellH = reps.length > 5 ? 28 : 32;
  // Total vs the weekly goal: green at or above it, yellow within 25%, orange below that.
  const goalPct = g.total / g.goal;
  const goalColor = goalPct >= 1 ? 'var(--green-hi)' : goalPct >= 0.75 ? 'var(--gold)' : 'var(--orange)';
  const mHead = `<span></span>${g.days.map((d, i) => `<span class="mh"${isToday(i) ? ' style="background:var(--gold);color:var(--ink);border-radius:4px"' : past(i) ? ' style="color:var(--dim)"' : ''}>${DAYS[i]} ${dnum(d.day)}</span>`).join('')}<span class="mh tot">Total</span>`;
  const mBody = reps.map((r, ri) => `<span class="mr"${r.other ? ' style="color:var(--muted)"' : ''}>${esc(r.name)}</span>${repCells[ri].map((v, i) => (v
    ? `<span class="mc" style="height:${cellH}px;background:rgba(var(--green-rgb),${(0.18 + 0.72 * (v / cMaxM)).toFixed(2)})${fade(i)}">${v}</span>`
    : `<span class="mc" style="height:${cellH}px;color:var(--dim);font-weight:400${fade(i)}">·</span>`)).join('')}<span class="mt tot">${r.n}</span>`).join('');
  const mFoot = `<span class="mr" style="color:var(--muted)">Per day</span>${g.days.map((d, i) => `<span class="mt"${past(i) ? ' style="color:var(--dim)"' : d.n < dayMid ? ' style="color:var(--orange)"' : ''}>${d.n}<span class="mood"${past(i) ? ' style="opacity:.35"' : ''}>${mood(d.n)}</span></span>`).join('')}<span class="mt tot all" style="color:${goalColor}">${g.total}</span>`;
  const band = (g.todayIdx >= 0 ? `<div class="today" style="grid-column:${g.todayIdx + 2} / span 1"></div>` : '')
    + '<div class="totband" style="grid-column:7 / span 1"></div>'
    + `<div class="dayband" style="grid-row:${reps.length + 2} / span 1"></div>`;
  const mtgGrid = reps.length
    ? `<div class="mx" style="grid-template-rows:repeat(${reps.length + 2},auto)">${mHead}${mBody}${mFoot}${band}</div>`
    : `<div class="empty" style="font-size:18px">No meetings booked for ${g.upcoming ? 'next' : 'this'} week yet</div>`;
  const mtgTitle = g.upcoming ? 'Meetings next week · by RPD' : 'Meetings this week · by RPD';
  const dayLbl = (arr) => arr.map((d, i) => `<p>${DAYS[i]} ${dnum(d.day)}</p>`).join('');

  const charts = `<section style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;height:340px;flex-shrink:0">
<div class="card panel"><div class="ph"><h2 class="lbl">Calls per day, this week</h2><span class="key"><span class="sw g"></span>Outbound</span><span class="key"><span class="sw y"></span>Inbound</span></div>
<div class="cols" style="grid-template-columns:repeat(5,minmax(0,1fr))">${callCols}</div><div class="xl" style="grid-template-columns:repeat(5,minmax(0,1fr))">${dayLbl(s.callDays)}</div></div>
<div class="card panel"><div class="ph"><h2 class="lbl">${mtgTitle}</h2><span class="goal"><i>Weekly goal</i><b>${g.goal}</b></span></div>
${mtgGrid}</div>
</section>`;

  // Last month's leads funnelling into appointments sat, by lead source (a Sankey-style funnel).
  // Left: every lead, stacked by source. Right: the appointments sat from each source, on the
  // same scale, gathered into a narrower column. Each band narrows from a source's leads to its
  // sat appointments, so the drop-off reads left to right.
  const prevMon = MONTHS[Number(win.prevMonthStart.slice(5, 7)) - 1];
  const f = s.funnel;
  let funnelBody;
  if (!f) funnelBody = '<span class="sub">waiting for Zoho</span>';
  else if (!f.rows.length) funnelBody = `<span class="sub">No leads or appointments in ${prevMon}</span>`;
  else funnelBody = funnelRows(f);
  const bottom = `<section style="display:flex;flex-direction:column;flex-grow:1;min-height:0">
<div class="card panel" style="gap:10px;flex-grow:1"><div class="ph"><h2 class="lbl">Lead conversion tracking · ${prevMon}</h2><span class="key"><span class="sw" style="background:rgba(var(--green-rgb),.32);border:1px solid rgba(var(--green-hi-rgb),.6)"></span>Leads</span><span class="key"><span class="sw g" style="background:var(--green-hi)"></span>Appointments sat</span>${f ? `<span class="key"><b style="color:var(--green-hi)">${pct(f.sat, f.leads)}</b>overall</span>` : ''}</div>
${funnelBody}</div>
</section>`;
  return kpis + charts + bottom;
}

// ---------------- MIDDLE: Sales Pipeline ----------------
function pipelineBoard(p, win) {
  if (!p) return waiting();
  const curM = p.months.length;
  const nd = p.newDeals;
  const newTile = nd
    ? `<div class="card kpi"><p class="lbl">New deals · This month</p><p class="big">${nd.n}</p></div>`
    : `<div class="card kpi"><p class="lbl">New deals · This month</p><p class="big">–</p><p class="sub">waiting for Zoho</p></div>`;
  const kpis = `<div class="sec"><p class="grp"><i style="background:var(--green)"></i>Month &amp; year to date</p><section class="kpis">
${newTile}
<div class="card kpi gold"><p class="lbl">Avg deal size · ${win.today.slice(0, 4)}</p><p class="big" style="font-size:76px">${money(p.avgStd)}</p></div>
<div class="card kpi"><p class="lbl">Closed won · This month</p><p class="big" style="font-size:76px">${money(p.mtdAmt)}</p></div>
<div class="card kpi green"><p class="lbl">Closed won · ${win.today.slice(0, 4)}</p><p class="big" style="font-size:76px">${money(p.ytdAmt)}</p></div>
</section></div>`;

  // Tall enough that the chart card fills the space under the top row on its own.
  const plotH = 490;
  const maxTot = Math.max(1, ...p.months.map((m) => m.amt));
  const scaleMax = maxTot * 1.12;
  const step = [50e3, 100e3, 250e3, 500e3, 1e6, 2e6, 5e6].find((s) => scaleMax / s <= 4) || 1e7;
  let grid = '';
  for (let v = step; v < scaleMax; v += step) {
    const y = Math.round((v / scaleMax) * plotH);
    grid += `<div aria-hidden="true" style="position:absolute;left:0;right:0;bottom:${y}px;border-top:1px dashed var(--line)"></div><span aria-hidden="true" style="position:absolute;left:0;bottom:${y + 6}px;font-size:13px;color:var(--muted)">${money(v).replace('.00M', 'M')}</span>`;
  }
  const n = curM;
  // Columns sit edge to edge (spacing comes from padding), so month i's center is at (i + 0.5) / n.
  const colPad = n > 9 ? 9 : 14;
  const cols = p.months.map((m, i) => {
    const mtd = i === curM - 1;
    // One segment per layout (department). The biggest layout sits at the bottom, so list top-down.
    const segs = p.wonLayouts.map((l) => ({ l, h: Math.round((((m.by[l.name] || {}).amt || 0) / scaleMax) * plotH) })).filter((s) => s.h > 0).reverse();
    const stack = segs.map((s, k) => `<div style="height:${s.h}px;background:${s.l.color === '#71a62b' ? 'linear-gradient(180deg,var(--green),var(--green-lo))' : themed(s.l.color)}${k === 0 ? ';border-radius:4px 4px 0 0' : ''}"></div>`).join('');
    return `<div class="col" style="padding:0 ${colPad}px"><p class="num" style="font-size:22px;white-space:nowrap;letter-spacing:-.02em;position:relative;z-index:1;text-shadow:0 0 5px var(--ink),0 0 5px var(--ink),0 0 5px var(--ink)${mtd ? ';color:var(--gold)' : ''}">${money(m.amt)}</p>${stack}</div>`;
  }).join('');

  // Linear trend over completed months only (metrics.js monthTrend).
  let trendSvg = '';
  let trendKey = '';
  if (p.trend) {
    const { months: k, slope, at } = p.trend;
    const y = (v) => Math.max(0, Math.min(plotH, plotH - (v / scaleMax) * plotH)).toFixed(1);
    const x = (i) => (((i + 0.5) / n) * 1000).toFixed(1);
    trendSvg = `<svg aria-hidden="true" viewBox="0 0 1000 ${plotH}" preserveAspectRatio="none" style="position:absolute;left:0;bottom:0;width:100%;height:${plotH}px;overflow:visible;pointer-events:none"><line x1="${x(0)}" y1="${y(at(0))}" x2="${x(k - 1)}" y2="${y(at(k - 1))}" stroke="var(--text)" stroke-width="3" stroke-dasharray="10 8" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
    trendKey = `<span class="key"><span style="width:30px;border-top:3px dashed var(--text);display:inline-block"></span>Trend YTD: ${slope >= 0 ? '+' : '−'}${money(Math.abs(slope))}/mo</span>`;
  }
  const monthLbls = p.months.map((m, i) => `<p class="sub" style="text-align:center${i === n - 1 ? ';color:var(--gold)' : ''}">${MONTHS[m.m - 1]}</p>`).join('');
  const counts = p.months.map((m, i) => `<p style="margin:0;text-align:center;font-weight:700;font-size:16px${i === n - 1 ? ';color:var(--gold)' : ''}">${m.n}</p>`).join('');
  const layoutKeys = p.wonLayouts.map((l) => `<span class="key"><span class="sw" style="background:${themed(l.color)}"></span>${esc(l.short)}</span>`).join('');
  const left = `<div class="card panel" style="flex-grow:1"><div class="ph lgkey"><h2 class="lbl">Closed-won revenue by month · by department</h2>${layoutKeys}${trendKey}</div>
<div style="position:relative;height:${plotH + 30}px;display:flex;padding-left:72px">${grid}
<div style="position:relative;flex-grow:1;display:grid;grid-template-columns:repeat(${n},minmax(0,1fr));gap:0;align-items:end;border-bottom:1px solid var(--line)">${cols}${trendSvg}</div></div>
<div style="display:grid;grid-template-columns:72px repeat(${n},minmax(0,1fr));column-gap:0;row-gap:8px;align-items:center"><span></span>${monthLbls}<span style="font-size:13px;color:var(--muted)">Deals won</span>${counts}</div></div>`;

  return `${kpis}<section style="display:flex;flex-direction:column;flex-grow:1;min-height:0">${left}</section>`;
}

// ---------------- RIGHT: Operations ----------------
function tile(t) {
  if (!t.wk) return `<div class="card tile"><p class="lbl">${esc(t.label)}</p><div class="tl"><p class="big">–</p><p class="sub">waiting for Zoho</p></div></div>`;
  const cur = t.wk[3], prev = t.wk[2];
  const mx = Math.max(1, ...t.wk);
  const bars = t.wk.map((v, i) => `<div class="${i === 3 ? 'vg' : 'pw'}" style="height:${v ? `${Math.max(4, Math.round((v / mx) * 100))}%` : '2px'}"></div>`).join('');
  return `<div class="card tile"><p class="lbl">${esc(t.label)}</p><div class="tl"><p class="big">${cur}</p><p class="sub">${short(delta(cur, prev, 'vs last wk'))}</p></div>
<div class="tr"><div class="spark">${bars}</div><div class="wkn">${t.wk.map((v) => `<span>${v}</span>`).join('')}</div></div></div>`;
}

// Cumulative flow for a pair of tiles (permits submitted vs received, tickets in vs closed):
// running totals by day over the last 4 weeks, with the gap between them shaded.
// The gap is how much the queue grew in these 4 weeks, not the all-time backlog.
const FLOW_IN = 'var(--orange)', FLOW_OUT = 'var(--green)'; // the phone view defines the same variables
const FLOW_COL = 800, FLOW_W = 540; // card width on the board; chart viewBox width inside it
function flowChart(a, b, win, W) {
  const H = 132, x0 = 8, x1 = W - 60, y0 = 10, y1 = H - 20; // the right 60 holds the gap label
  const start = win.weeks[0];
  const n = Math.max(1, Math.min(28, Math.round((new Date(`${win.today}T12:00:00Z`) - new Date(`${start}T12:00:00Z`)) / 864e5) + 1));
  const cum = (dates) => {
    const out = []; let c = 0;
    for (let i = 0; i < n; i++) { const d = addDays(start, i); c += dates.filter((x) => x === d).length; out.push(c); }
    return out;
  };
  const A = cum(a.dates), B = cum(b.dates);
  const top = Math.max(4, A[n - 1], B[n - 1]);
  // The axis ends at today, so the lines run the full width.
  const x = (i) => (x0 + ((x1 - x0) * i) / Math.max(1, n - 1)).toFixed(1);
  const y = (v) => (y1 - (v / top) * (y1 - y0)).toFixed(1);
  const line = (arr) => arr.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const area = (arr) => `${x(0)},${y1} ${line(arr)} ${x(n - 1)},${y1}`;
  const gap = A[n - 1] - B[n - 1];
  const ya = Number(y(A[n - 1])), yb = Number(y(B[n - 1])), xe = Number(x(n - 1));
  const mid = (ya + yb) / 2;
  const bracket = Math.abs(yb - ya) >= 14
    ? `<path d="M${xe + 8},${Math.min(ya, yb) + 2} q6,0 6,6 v${Math.abs(yb - ya) / 2 - 10} l5,4 l-5,4 v${Math.abs(yb - ya) / 2 - 10} q0,6 -6,6" fill="none" stroke="var(--text)" stroke-width="1.5"/>` : '';
  const ticks = win.weeks.filter((w, i) => i * 7 <= n - 1).map((w, i) => `<line x1="${x(i * 7)}" x2="${x(i * 7)}" y1="${y1}" y2="${y1 + 4}" stroke="var(--dim)"/><text x="${x(i * 7)}" y="${H - 4}" fill="var(--muted)" font-size="12" text-anchor="${i ? 'middle' : 'start'}">${md(w)}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Running totals over the last 4 weeks: ${esc(a.label)} ${A[n - 1]}, ${esc(b.label)} ${B[n - 1]}" font-family="Inter,Verdana,sans-serif">
<defs><linearGradient id="fg-${a.key}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${FLOW_IN}" stop-opacity=".55"/><stop offset="1" stop-color="${FLOW_IN}" stop-opacity=".15"/></linearGradient></defs>
<line x1="${x0}" x2="${x1}" y1="${y1}" y2="${y1}" stroke="var(--line)"/>
<polygon points="${area(A)}" fill="url(#fg-${a.key})"/><polygon points="${area(B)}" fill="var(--green-dk)"/>
<polyline points="${line(A)}" fill="none" stroke="${FLOW_IN}" stroke-width="3.5" stroke-linejoin="round"/>
<polyline points="${line(B)}" fill="none" stroke="${FLOW_OUT}" stroke-width="3.5" stroke-linejoin="round"/>
${bracket}<text x="${xe + (bracket ? 24 : 10)}" y="${mid + 6}" fill="var(--text)" font-size="17" font-weight="700">${gap > 0 ? '+' : ''}${gap}</text>
<text x="${xe + (bracket ? 24 : 10)}" y="${mid + 21}" fill="var(--muted)" font-size="11">queue</text>${ticks}</svg>`;
}
function flowMetric(t, color) {
  const cur = t.wk[3], prev = t.wk[2];
  return `<div class="fm"><span class="n" style="color:${color}">${cur}</span><span class="t"><b style="color:${color}">${esc(t.short)}</b><span>${short(delta(cur, prev, 'vs last wk'))}</span></span></div>`;
}
// One card for a pair: this week's two counts on the left, the 4-week flow chart on the right.
function flowCard(title, a, b, win, W) {
  if (!a.wk || !b.wk) return `<div class="card flow"><p class="lbl">${esc(title)}</p><div class="fl"><p class="sub">waiting for Zoho</p></div></div>`;
  return `<div class="card flow"><p class="lbl">${esc(title)}</p>
<div class="fl">${flowMetric(a, FLOW_IN)}${flowMetric(b, FLOW_OUT)}</div><div class="fc">${flowChart(a, b, win, W)}</div></div>`;
}

function lineChart(pr) {
  const xs = [70, 182, 294, 406, 518, 630, 742];
  const top = Math.max(5, ...pr.lastCum, ...pr.thisCum);
  const niceTop = Math.ceil(top / 5) * 5;
  const y = (v) => Math.round(380 - (v / niceTop) * 340);
  let grid = '';
  for (let v = 0; v <= niceTop; v += niceTop / 4) {
    grid += `<line x1="52" y1="${y(v)}" x2="752" y2="${y(v)}" stroke="var(--line)" ${v ? 'stroke-dasharray="4 6"' : ''}/><text x="40" y="${y(v) + 5}" fill="var(--muted)" font-size="14" text-anchor="end">${Math.round(v)}</text>`;
  }
  const last = pr.lastCum.map((v, i) => `${xs[i]},${y(v)}`).join(' ');
  const upto = pr.thisCum.slice(0, pr.todayIdx + 1);
  const cur = upto.map((v, i) => `${xs[i]},${y(v)}`).join(' ');
  const dots = upto.map((v, i) => `<circle cx="${xs[i]}" cy="${y(v)}" r="8" fill="var(--green)" stroke="var(--ink)" stroke-width="3"/><text x="${xs[i]}" y="${y(v) - 16}" fill="var(--text)" font-size="18" font-weight="700" text-anchor="middle">${v}</text>`).join('');
  const lastEnd = `<text x="${xs[6]}" y="${y(pr.lastCum[6]) - 14}" fill="var(--muted)" font-size="15" text-anchor="middle">${pr.lastCum[6]}</text>`;
  const days = DAYS.map((d, i) => `<text x="${xs[i]}" y="412" fill="var(--muted)" font-size="15" text-anchor="middle">${d}</text>`).join('');
  return `<svg viewBox="0 0 770 420" role="img" aria-label="Running total of projects created this week versus last week" style="width:100%;flex-grow:1;min-height:0" font-family="Inter,Verdana,sans-serif">${grid}
<polyline points="${last}" fill="none" stroke="var(--text-2)" stroke-width="2" stroke-dasharray="7 6"/>${lastEnd}
<polyline points="${cur}" fill="none" stroke="var(--green)" stroke-width="5" stroke-linejoin="round"/>${dots}${days}</svg>`;
}

function opsBoard(o, win) {
  // Two rows: pre-construction on top; installs and service tickets underneath.
  // Permits and tickets are pairs (in vs out), shown as one flow card each.
  const by = (k) => o.tiles.find((t) => t.key === k);
  const pair = (ka, sa, kb, sb) => [{ ...by(ka), short: sa }, { ...by(kb), short: sb }];
  const [pA, pB] = pair('permitApp', 'Submitted', 'permitOk', 'Received');
  const [tA, tB] = pair('ticketsIn', 'Incoming', 'ticketsClosed', 'Closed');
  const pre = ['projects', 'design'].map(by), inst = o.tiles.filter((t) => t.group === 'install');
  const head = (label, n, color) => `<p class="grp" style="grid-column:span ${n}"><i style="background:${color}"></i>${label}</p>`;
  // Both flow cards sit in the same fixed-width right column so their edges line up.
  const cols = (n) => `grid-template-columns:repeat(${n},minmax(0,1fr)) ${FLOW_COL}px`;
  const tiles = `<section class="tiles"><div class="trow" style="${cols(pre.length)}">${head('Pre-construction', pre.length + 1, 'var(--green)')}${pre.map(tile).join('')}${flowCard('Permits', pA, pB, win, FLOW_W)}</div>
<div class="trow" style="${cols(inst.length)}">${head('Installs completed', inst.length, 'var(--gold)')}${head('Service tickets', 1, 'var(--orange)')}${inst.map(tile).join('')}${flowCard('Tickets', tA, tB, win, FLOW_W)}</div></section>`;
  const pr = o.projects;
  const line = pr ? `<div class="card panel" style="gap:10px"><div class="ph"><h2 class="lbl">Projects created · running total</h2><span class="key"><span style="width:18px;height:4px;background:var(--green);display:inline-block"></span>This week</span><span class="key"><span style="width:18px;border-top:2px dashed var(--text-2);display:inline-block"></span>Last week</span></div>${lineChart(pr)}</div>` : waiting();
  const gMax = pr ? Math.max(1, ...pr.groups.map((g) => g.n)) : 1;
  const types = pr ? `<div class="card panel"><div class="ph"><h2 class="lbl">New projects by type</h2></div>
<div class="hb" style="grid-template-columns:170px minmax(0,1fr) 40px 64px;gap:16px 14px"><span style="font-size:13px;color:var(--muted)">Type</span><span></span><span style="font-size:13px;color:var(--muted);text-align:right">4 wk</span><span style="font-size:13px;color:var(--muted);text-align:right">this wk</span>
${pr.groups.slice(0, 8).map((g) => `<span style="color:var(--text-2)">${esc(g.name)}</span><div class="bar g" style="width:${Math.max(1, (g.n / gMax) * 100).toFixed(1)}%"></div><span class="r">${g.n}</span><span style="text-align:right;font-weight:700;color:${g.now ? 'var(--gold)' : 'var(--muted)'}">${g.now}</span>`).join('')}</div></div>` : waiting();
  // Same columns and gap as the tile rows, so the two bottom cards split where the Tickets card starts.
  return `${tiles}<section style="display:grid;grid-template-columns:minmax(0,1fr) ${FLOW_COL}px;gap:20px;flex:0 0 420px;min-height:0">${line}${types}</section>`;
}

// opts.qr: inline SVG of today's phone sign-in code for this board, shown bottom-right.
// opts.theme: the theme pack (src/themes); its <style> rides along with every refresh so a theme change
// reaches the TV on its next poll. opts.bare leaves that tag out (renderPage puts it in <head>).
function renderBoard(board, metrics, sources, opts = {}) {
  const style = opts.bare ? '' : themes.styleTag(opts.theme || themes.DEFAULT);
  return style + renderBoardBody(board, metrics, sources, opts);
}
function renderBoardBody(board, metrics, sources, opts) {
  if (!metrics) return `<header><h1>${esc(BOARDS[board].title)}</h1></header><main>${waiting('Connecting to Zoho…')}</main>${qrBlock(opts.qr)}`;
  const body = board === 'left' ? salesBoard(metrics.sales, metrics.win)
    : board === 'middle' ? pipelineBoard(metrics.pipeline, metrics.win)
      : opsBoard(metrics.ops, metrics.win);
  // With a QR, the bottom-right card gets extra right padding so nothing sits under the code.
  return `${header(board, sources)}<main${opts.qr ? ' class="hasqr"' : ''}>${body}</main>${qrBlock(opts.qr)}`;
}

const CLIENT_JS = `
(function(){
  var stage=document.getElementById('stage'),fx=document.getElementById('fx'),theme='THEME_ID';
  function fit(){var s=Math.min(innerWidth/1920,innerHeight/1080),l=((innerWidth-1920*s)/2)+'px',t=((innerHeight-1080*s)/2)+'px';
    [stage,fx].forEach(function(e){if(!e)return;e.style.transform='scale('+s+')';e.style.left=l;e.style.top=t;});}
  addEventListener('resize',fit);fit();
  var fails=0,loadedAt=Date.now();
  function poll(){
    var u=location.pathname+(location.search?location.search+'&':'?')+'fragment=1';
    fetch(u,{cache:'no-store',credentials:'same-origin'}).then(function(r){if(!r.ok)throw new Error(r.status);return r.text();})
      .then(function(html){
        // A different theme pack is live now (changed on the server, or the season turned): reload to pick up its overlay.
        var m=/^<style data-theme="([^"]*)"/.exec(html);if(m&&m[1]!==theme){location.reload();return;}
        stage.innerHTML=html;fails=0;})
      .catch(function(){fails++;if(fails>=6)location.reload();});
    if(Date.now()-loadedAt>6*3600*1000)location.reload();
  }
  setInterval(poll,POLL_MS);
})();`;

// Phone flares: check every few seconds and float any new ones across this TV.
// opts.flareSince = the newest flare id when the page was made (so old ones don't replay).
const FLARE_JS = `
(function(){
  var since=FLARE_SINCE;
  function check(){
    var u=location.pathname+(location.search?location.search+'&':'?')+'flares='+since;
    fetch(u,{cache:'no-store',credentials:'same-origin'}).then(function(r){return r.ok?r.json():null;}).then(function(j){
      if(!j)return;
      if(j.last<since)since=0; // server restarted
      j.flares.forEach(function(f,i){if(f.leg!=null)flareParadeIn(f.emoji,f.in,f.leg);else flareBurstIn(f.emoji,(f.in||0)+i*900);});
      since=Math.max(since,j.last);
    }).catch(function(){});
  }
  setInterval(check,3000);
})();`;

function renderPage(board, metrics, sources, pollMs, opts = {}) {
  const flares = opts.flareSince != null;
  const theme = opts.theme || themes.DEFAULT;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>CFES · ${esc(BOARDS[board].title)}</title>${FONTS}${flares ? flare.FONT_LINK : ''}<style>${CSS}${flares ? flare.CSS : ''}</style>${themes.styleTag(theme)}</head>
<body><div id="stage">${renderBoard(board, metrics, sources, { ...opts, bare: true })}</div>${theme.fx ? `<div id="fx" aria-hidden="true" data-leg="${Math.max(0, Object.keys(BOARDS).indexOf(board))}">${theme.fx}</div>` : ''}${flares ? '<div id="flares" aria-hidden="true"></div>' : ''}<script>${CLIENT_JS.replace('POLL_MS', String(pollMs)).replace('THEME_ID', theme.id)}${theme.js || ''}${flares ? flare.BURST_JS + FLARE_JS.replace('FLARE_SINCE', String(opts.flareSince)) : ''}</script></body></html>`;
}

module.exports = { BOARDS, boardFreshness, renderPage, renderBoard, FONTS, flowChart, FLOW_IN, FLOW_OUT };
