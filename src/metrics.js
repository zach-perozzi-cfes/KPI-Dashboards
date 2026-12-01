'use strict';
// Turns raw Zoho rows into the numbers each board shows. All dates are America/New_York.

const TZ = 'America/New_York';
const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

function nyDate(v) {
  if (!v) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : ymd.format(d);
}
function addDays(ds, n) {
  const d = new Date(`${ds}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function dow(ds) { return new Date(`${ds}T12:00:00Z`).getUTCDay(); } // 0 = Sunday
function mondayOf(ds) { return addDays(ds, -((dow(ds) + 6) % 7)); }
function inRange(ds, from, toExcl) { return ds && ds >= from && ds < toExcl; }

function windowFor(now = new Date()) {
  const today = nyDate(now.toISOString());
  const ws = mondayOf(today);
  const weeks = [addDays(ws, -21), addDays(ws, -14), addDays(ws, -7), ws];
  const monthStart = `${today.slice(0, 8)}01`;
  const prevMonthStart = `${addDays(monthStart, -1).slice(0, 8)}01`;
  return {
    monthStart,
    prevMonthStart,
    prevMonthEnd: addDays(monthStart, -1),
    today,
    ws,
    weeks,
    nextWs: addDays(ws, 7),
    fetchFrom: addDays(ws, -22),
    fetchTo: addDays(ws, 13),
    yearStart: `${today.slice(0, 4)}-01-01`,
  };
}

function weekIndex(ds, weeks) {
  for (let i = 0; i < weeks.length; i++) if (inRange(ds, weeks[i], addDays(weeks[i], 7))) return i;
  return -1;
}
function perWeek(dates, weeks) {
  const out = weeks.map(() => 0);
  for (const d of dates) { const i = weekIndex(d, weeks); if (i >= 0) out[i]++; }
  return out;
}

// ---------- Sales ----------
// CRM user ids -> full names. The CRM owner field only carries a last name for these
// users; anyone not listed shows the name CRM sends.
const REP_NAMES = {
  '4669422000033748001': 'Dar Hubsch',
  '4669422000061733042': 'Caleb Timothy',
  '4669422000001469001': 'John Padden',
  '4669422000001703001': 'Robert Parker',
  '4669422000210151001': 'Quintin Driskell',
};
// Owners left out of the meetings-by-rep grid (and its totals). The other meeting counts keep them.
const GRID_EXCLUDE = new Set([
  '4669422000210151001', // Quintin Driskell
]);

// Inside sales reps whose calls count. The phone integration logs every call under one CRM
// user, so the rep is read from the line name in the Subject, e.g.
// "Call Nicole Brugman +1910... → +1..." (outbound) or "Call +1... → Nicole Brugman +1910..." (inbound).
const CALL_REPS = ['Nicole Brugman', 'Quintin Driskell', 'Michael Broadhurst'];
const isRepCall = (subject) => CALL_REPS.some((n) => (subject || '').toLowerCase().includes(n.toLowerCase()));
// Which rep's line a call was on (for the phone drill-down).
const callRep = (subject) => CALL_REPS.find((n) => (subject || '').toLowerCase().includes(n.toLowerCase())) || null;
const isOut = (type) => /out/i.test(type || '');
// Inside sales reps whose closed activities count. Unlike calls, a CRM Task has a real owner, so the
// reps are matched by CRM user id (the owner field only carries a last name).
const ACTIVITY_REPS = {
  '4669422000104008001': 'Nicole Brugman',
  '4669422000210151001': 'Quintin Driskell',
  '4669422000104447003': 'Michael Broadhurst',
};
const isRepActivity = (r) => Boolean(ACTIVITY_REPS[r.ownerId]);
// Weekly goal for the meetings-by-rep grid total (appointments on the calendar Mon-Fri).
const MEETING_GOAL = 32;
// "Sat": Appointment Quality filled in and not "D (Not Good, Questionable)".
const isSat = (q) => Boolean(q) && !/^D /.test(q);
// Service deals: Pipeline contains "CFSS".
const isService = (pipeline) => /cfss/i.test(pipeline || '');
const isWeekend = (ds) => dow(ds) === 0 || dow(ds) === 6;
// Meetings-by-rep grid: Mon-Fri of this week, or next week on Sat/Sun.
const gridWeekStart = (win) => (isWeekend(win.today) ? win.nextWs : win.ws);
const repName = (r) => REP_NAMES[r.ownerId] || r.owner || 'Unassigned';
const sumBy = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
// Sorted [name, count] pairs -> the top 8 as { name, n }, plus one "Other (k sources)" row for the rest.
// The drill-down (drill.js topNames) splits records the same way, so its lists match these bars.
function topWithOther(sorted, n = 8) {
  const top = sorted.slice(0, n).map(([name, c]) => ({ name, n: c }));
  const rest = sorted.slice(n);
  if (rest.length) top.push({ name: `Other (${rest.length} source${rest.length > 1 ? 's' : ''})`, n: sumBy(rest, (x) => x[1]), other: true });
  return top;
}

function sales(src, win) {
  if (!src.leads.data || !src.calls.data || !src.meetings.data) return null;
  const leadDates = src.leads.data.map((r) => ({ d: nyDate(r.t), src: r.src }));
  const calls = src.calls.data.filter((r) => isRepCall(r.subject)).map((r) => ({ d: nyDate(r.t), out: isOut(r.type) }));
  const mtgDates = src.meetings.data.map((r) => nyDate(r.t));

  const leadsWk = perWeek(leadDates.map((x) => x.d), win.weeks);
  const callsWk = perWeek(calls.map((x) => x.d), win.weeks);
  // Closed activities (CRM Tasks marked Completed) by the three inside sales reps, by Closed_Time.
  // null while that source has no data, so the tile can show a dash instead of a false zero.
  const actWk = src.activities && src.activities.data
    ? perWeek(src.activities.data.filter(isRepActivity).map((r) => nyDate(r.t)), win.weeks)
    : null;
  const mtgWk = perWeek(mtgDates, win.weeks);

  const callDays = [0, 1, 2, 3, 4].map((i) => {
    const day = addDays(win.ws, i);
    const c = calls.filter((x) => x.d === day);
    return { day, out: c.filter((x) => x.out).length, inb: c.filter((x) => !x.out).length };
  });
  const thisWeekCalls = calls.filter((x) => weekIndex(x.d, [win.ws]) === 0);
  const nextDays = [0, 1, 2, 3, 4].map((i) => {
    const day = addDays(win.nextWs, i);
    return { day, n: mtgDates.filter((d) => d === day).length };
  });

  // This week's meetings (Mon-Fri), split by meeting owner (the rep running it).
  // On Saturday and Sunday the week is over, so the grid shows the week ahead.
  const weekend = isWeekend(win.today);
  const gridWs = gridWeekStart(win);
  const gridMtgs = src.meetings.data
    .filter((r) => !GRID_EXCLUDE.has(r.ownerId))
    .map((r) => ({ d: nyDate(r.t), owner: repName(r) }))
    .filter((x) => inRange(x.d, gridWs, addDays(gridWs, 5)));
  const repTotals = new Map();
  for (const m of gridMtgs) repTotals.set(m.owner, (repTotals.get(m.owner) || 0) + 1);
  const reps = [...repTotals.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, n]) => ({ name, n }));
  const gridDays = [0, 1, 2, 3, 4].map((i) => {
    const day = addDays(gridWs, i);
    const todays = gridMtgs.filter((m) => m.d === day);
    return { day, n: todays.length, byRep: reps.map((r) => todays.filter((m) => m.owner === r.name).length) };
  });
  const mtgGrid = {
    ws: gridWs,
    upcoming: weekend,
    days: gridDays,
    reps,
    todayIdx: weekend ? -1 : gridDays.findIndex((d) => d.day === win.today),
    total: gridMtgs.length,
    goal: MEETING_GOAL,
    ahead: gridMtgs.filter((m) => m.d >= win.today).length,
  };

  const counts = new Map();
  for (const l of leadDates) {
    if (!inRange(l.d, win.weeks[0], addDays(win.ws, 7))) continue;
    counts.set(l.src, (counts.get(l.src) || 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  // Appointments sat last month, by lead source. A deal counts when its Appointment_Date
  // falls in last month and Appointment Quality is filled in and not "D". This rule was
  // fitted to the "Appointments Sat by Source - Last Month" report in CRM.
  let apptSat = null;
  const satCounts = new Map();
  if (src.apptSat && src.apptSat.data) {
    for (const r of src.apptSat.data) {
      const d = nyDate(r.t);
      if (!inRange(d, win.prevMonthStart, win.monthStart)) continue;
      if (!isSat(r.q)) continue;
      satCounts.set(r.src, (satCounts.get(r.src) || 0) + 1);
    }
    const satSorted = [...satCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    apptSat = { rows: topWithOther(satSorted), total: sumBy(satSorted, (x) => x[1]) };
  }

  // Last month's leads vs appointments sat, per lead source (the board's funnel card). Both
  // sides cover the same month. A sat appointment can come from a lead created earlier, so a
  // source can show more sat than leads.
  let funnel = null;
  if (apptSat) {
    const leadCounts = new Map();
    for (const l of leadDates) {
      if (inRange(l.d, win.prevMonthStart, win.monthStart)) leadCounts.set(l.src, (leadCounts.get(l.src) || 0) + 1);
    }
    const names = [...new Set([...leadCounts.keys(), ...satCounts.keys()])];
    const all = names.map((name) => ({ name, leads: leadCounts.get(name) || 0, sat: satCounts.get(name) || 0 }))
      .sort((a, b) => b.leads - a.leads || b.sat - a.sat || a.name.localeCompare(b.name));
    const top = all.slice(0, 8);
    const rest = all.slice(8);
    if (rest.length) top.push({ name: `Other (${rest.length} source${rest.length > 1 ? 's' : ''})`, leads: sumBy(rest, (x) => x.leads), sat: sumBy(rest, (x) => x.sat), other: true });
    funnel = { rows: top, leads: sumBy(all, (x) => x.leads), sat: sumBy(all, (x) => x.sat) };
  }

  return {
    apptSat, funnel,
    leadsWk, callsWk, actWk, mtgWk,
    callsOut: thisWeekCalls.filter((x) => x.out).length,
    callsIn: thisWeekCalls.filter((x) => !x.out).length,
    callDays, nextDays, mtgGrid,
    nextTotal: nextDays.reduce((s, x) => s + x.n, 0),
    sources: topWithOther(sorted),
    sourcesTotal: sumBy(sorted, (x) => x[1]),
  };
}

// ---------- Pipeline ----------
const STAGE_ORDER = [
  'Pre-Appointment', 'Pending Reschedule', 'Post Appointment Questionnaire Completed', 'Survey Review', 'Design Pending',
  'Proposal Review-20', 'Proposal Review-40', 'Proposal Review-60', 'Proposal Review-80', 'Negotiation',
  'Send to Energy Saver', 'Change Order', 'Nurture',
];
const LAYOUT_SHORT = {
  'CFSS Standard Deal': 'Standard',
  'Service Deal': 'Service',
  'Energy Services': 'Energy Services',
  'EV Charging Deal': 'EV',
};
// Closed-won chart colors by layout (brand green / yellow / orange, then light grey). Anything else is mid grey.
const LAYOUT_COLOR = {
  'CFSS Standard Deal': '#71a62b',
  'Service Deal': '#ffdb05',
  'Energy Services': '#f49c20',
  'EV Charging Deal': '#eaeaea',
};
const layoutColor = (name) => LAYOUT_COLOR[name] || '#8c8c8c';
const layoutShort = (name) => LAYOUT_SHORT[name] || name;
// The "Avg deal size" tiles compare these two departments.
const STD_LAYOUT = 'CFSS Standard Deal';
const SVC_LAYOUT = 'Service Deal';
const stageRank = (s) => { const i = STAGE_ORDER.indexOf(s); return i < 0 ? 99 : i; };
const LATE = new Set(['Proposal Review-60', 'Proposal Review-80', 'Negotiation']);
const EARLY = new Set(['Proposal Review-20', 'Proposal Review-40']);

// Same days of last month as month-to-date (e.g. Oct 1-12 on Nov 12), capped at last month's end.
function newDealWindow(win) {
  const day = Number(win.today.slice(8, 10));
  const prevEnd = addDays(win.monthStart, -1);
  const prevSameEnd = addDays(win.prevMonthStart, day - 1) > prevEnd ? prevEnd : addDays(win.prevMonthStart, day - 1);
  return { day, prevEnd, prevSameEnd };
}

// New deals this month vs the same days of last month (by created date).
function newDeals(src, win) {
  if (!src.newDeals || !src.newDeals.data) return null;
  const rows = src.newDeals.data.map((d) => ({ d: nyDate(d.t), svc: isService(d.pipeline) }));
  const { day, prevEnd, prevSameEnd } = newDealWindow(win);
  const cur = rows.filter((r) => r.d && r.d >= win.monthStart && r.d <= win.today);
  const prevSame = rows.filter((r) => r.d && r.d >= win.prevMonthStart && r.d <= prevSameEnd).length;
  const prevTotal = rows.filter((r) => r.d && r.d >= win.prevMonthStart && r.d <= prevEnd).length;
  return { n: cur.length, std: cur.filter((r) => !r.svc).length, svc: cur.filter((r) => r.svc).length, prevSame, prevTotal, day };
}

function pipeline(src, win) {
  if (!src.openDeals.data || !src.wonDeals.data) return null;
  const byStage = new Map();
  for (const d of src.openDeals.data) {
    const s = byStage.get(d.stage) || { stage: d.stage, n: 0, amt: 0 };
    s.n++; s.amt += d.amount;
    byStage.set(d.stage, s);
  }
  const stages = [...byStage.values()].sort((a, b) => {
    return stageRank(a.stage) - stageRank(b.stage) || a.stage.localeCompare(b.stage);
  }).map((s) => ({ ...s, kind: LATE.has(s.stage) ? 'late' : EARLY.has(s.stage) ? 'early' : s.stage === 'Nurture' ? 'nurture' : 'other' }));

  // Open deals by stage x layout (CRM layouts = departments), departments ordered by size.
  const layoutN = new Map();
  const cell = new Map();
  for (const d of src.openDeals.data) {
    const l = d.layout || 'No layout';
    layoutN.set(l, (layoutN.get(l) || 0) + 1);
    const k = `${d.stage}\u0000${l}`;
    cell.set(k, (cell.get(k) || 0) + 1);
  }
  const layouts = [...layoutN.entries()].sort((a, b) => b[1] - a[1])
    .map(([name, n]) => ({ name, short: LAYOUT_SHORT[name] || name, n }));
  const matrix = stages.map((s) => ({
    stage: s.stage,
    total: s.n,
    cells: layouts.map((l) => cell.get(`${s.stage}\u0000${l.name}`) || 0),
  }));
  const cellMax = Math.max(1, ...matrix.flatMap((r) => r.cells));

  const year = win.today.slice(0, 4);
  const curMonth = Number(win.today.slice(5, 7));
  // Closed won by month x layout (the layout is the department). Each month has amt/n totals and
  // by[layout name] = { amt, n }; wonLayouts lists the layouts that closed anything this year,
  // biggest revenue first (that order is the stacking order, bottom to top).
  const months = Array.from({ length: curMonth }, (_, i) => ({ m: i + 1, amt: 0, n: 0, by: {} }));
  const layoutTot = new Map();
  for (const d of src.wonDeals.data) {
    if (!d.date || d.date.slice(0, 4) !== year) continue;
    const m = Number(d.date.slice(5, 7));
    if (m < 1 || m > curMonth) continue;
    const l = d.layout || 'No layout';
    const row = months[m - 1];
    const cellL = row.by[l] || (row.by[l] = { amt: 0, n: 0 });
    cellL.amt += d.amount; cellL.n++;
    row.amt += d.amount; row.n++;
    const t = layoutTot.get(l) || { amt: 0, n: 0 };
    t.amt += d.amount; t.n++;
    layoutTot.set(l, t);
  }
  const wonLayouts = [...layoutTot.entries()].sort((a, b) => b[1].amt - a[1].amt)
    .map(([name, t]) => ({ name, short: layoutShort(name), color: layoutColor(name), amt: t.amt, n: t.n }));
  const cur = months[curMonth - 1];
  const prev = curMonth > 1 ? months[curMonth - 2] : null;
  const late = stages.filter((s) => s.kind === 'late');
  const ytdOf = (name) => layoutTot.get(name) || { amt: 0, n: 0 };
  const ytdStdAmt = ytdOf(STD_LAYOUT).amt, ytdStdN = ytdOf(STD_LAYOUT).n;
  const ytdSvcAmt = ytdOf(SVC_LAYOUT).amt, ytdSvcN = ytdOf(SVC_LAYOUT).n;
  return {
    stages,
    layouts, matrix, cellMax,
    openAmt: sumBy(stages, (s) => s.amt), openN: sumBy(stages, (s) => s.n),
    lateAmt: sumBy(late, (s) => s.amt), lateN: sumBy(late, (s) => s.n),
    months, wonLayouts,
    mtdAmt: cur.amt, mtdN: cur.n,
    prevAmt: prev ? prev.amt : null,
    ytdAmt: sumBy(months, (m) => m.amt), ytdN: sumBy(months, (m) => m.n),
    ytdStdAmt, ytdStdN, ytdSvcAmt, ytdSvcN,
    avgStd: ytdStdN ? ytdStdAmt / ytdStdN : 0,
    avgSvc: ytdSvcN ? ytdSvcAmt / ytdSvcN : 0,
    trend: monthTrend(months.slice(0, curMonth - 1).map((m) => m.amt)),
    newDeals: newDeals(src, win),
  };
}

// Least-squares line over the completed months (the month-to-date month is left out).
// { months: k, slope, at(i) } with at(i) the line's value at month index i, or null under 3 months.
function monthTrend(done) {
  if (done.length < 3) return null;
  const k = done.length;
  const mx = (k - 1) / 2;
  const my = done.reduce((s, v) => s + v, 0) / k;
  let num = 0, den = 0;
  done.forEach((v, i) => { num += (i - mx) * (v - my); den += (i - mx) ** 2; });
  const slope = num / den;
  return { months: k, slope, at: (i) => my + slope * (i - mx) };
}

// ---------- Operations ----------
const TASK_KINDS = [
  { key: 'design', label: 'Designs complete', src: 'tasksDesign', test: (n) => /design/i.test(n) },
  { key: 'permitApp', label: 'Permits submitted', src: 'tasksPermit', test: (n) => /^permit application/i.test(n) },
  { key: 'permitOk', label: 'Permits received', src: 'tasksPermit', test: (n) => /^notify ho of permit approval/i.test(n) },
  { key: 'module', label: 'Module installs', src: 'tasksInstall', test: (n) => /^module install/i.test(n) },
  { key: 'electrical', label: 'Electrical installs', src: 'tasksInstall', test: (n) => /^electrical install/i.test(n) },
  { key: 'ev', label: 'EV chargers', src: 'tasksInstall', test: (n) => /^ev charger install/i.test(n) },
];
// Zoho Desk tickets: incoming by created time, closed by closed time.
const TICKET_KINDS = [
  { key: 'ticketsIn', label: 'Incoming tickets', field: 'created' },
  { key: 'ticketsClosed', label: 'Closed tickets', field: 'closed' },
];
const GROUP_LABELS = { EV: 'EV charger', 'Non PV Install': 'Non-PV install', Addition: 'PV addition', 'Commercial Installation': 'Commercial', 'Ungrouped Projects': 'Ungrouped' };

function ops(src, win) {
  const tiles = [];
  let projects = null;
  if (src.projects.data) {
    const rows = src.projects.data.map((p) => ({ d: nyDate(p.created), g: GROUP_LABELS[p.group] || p.group }));
    const wk = perWeek(rows.map((r) => r.d), win.weeks);
    tiles.push({ key: 'projects', label: 'Projects created', wk, group: 'pre' });
    const cumul = (start) => {
      let c = 0;
      return [0, 1, 2, 3, 4, 5, 6].map((i) => { const day = addDays(start, i); c += rows.filter((r) => r.d === day).length; return c; });
    };
    const groups = new Map();
    for (const r of rows) {
      if (!inRange(r.d, win.weeks[0], addDays(win.ws, 7))) continue;
      const g = groups.get(r.g) || { name: r.g, n: 0, now: 0 };
      g.n++; if (weekIndex(r.d, [win.ws]) === 0) g.now++;
      groups.set(r.g, g);
    }
    projects = {
      thisCum: cumul(win.ws), lastCum: cumul(win.weeks[2]),
      todayIdx: Math.min(6, Math.round((new Date(`${win.today}T12:00:00Z`) - new Date(`${win.ws}T12:00:00Z`)) / 864e5)),
      groups: [...groups.values()].sort((a, b) => b.n - a.n),
      total4: wk.reduce((s, x) => s + x, 0),
    };
  } else {
    tiles.push({ key: 'projects', label: 'Projects created', wk: null, group: 'pre' });
  }
  for (const k of TASK_KINDS) {
    const data = src[k.src].data;
    const dates = data ? data.filter((t) => k.test(t.name)).map((t) => nyDate(t.completed)) : null;
    const wk = dates ? perWeek(dates, win.weeks) : null;
    tiles.push({ key: k.key, label: k.label, wk, dates, group: ['module', 'electrical', 'ev'].includes(k.key) ? 'install' : 'pre' });
  }
  for (const k of TICKET_KINDS) {
    const data = src.tickets && src.tickets.data;
    const dates = data ? data.map((t) => nyDate(t[k.field])) : null;
    const wk = dates ? perWeek(dates, win.weeks) : null;
    tiles.push({ key: k.key, label: k.label, wk, dates, group: 'tickets' });
  }
  return { tiles, projects };
}

function computeAll(sources, now = new Date()) {
  const win = windowFor(now);
  return { win, sales: sales(sources, win), pipeline: pipeline(sources, win), ops: ops(sources, win) };
}

module.exports = {
  TZ, computeAll, windowFor, addDays, nyDate, inRange,
  GRID_EXCLUDE, CALL_REPS, ACTIVITY_REPS, isRepActivity, isRepCall, callRep, isOut, isSat, isService, gridWeekStart, repName,
  STD_LAYOUT, SVC_LAYOUT, layoutColor, layoutShort,
  stageRank, LAYOUT_SHORT, newDealWindow, TASK_KINDS, TICKET_KINDS, GROUP_LABELS,
};
