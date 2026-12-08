'use strict';

/* ================= State & storage ================= */
const STORE_KEY = 'calorie-tracker-v1';
const state = load();
let currentDate = todayKey();
let calMonth = currentDate.slice(0, 7); // YYYY-MM

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && s.days && s.settings) return s;
  } catch (e) { /* ignore */ }
  return { settings: { goalCal: 1800, goalBurn: 300, lang: 'ar' }, days: {} };
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
function day(key) { return state.days[key] || { food: [], act: [] }; }
function ensureDay(key) {
  if (!state.days[key]) state.days[key] = { food: [], act: [] };
  return state.days[key];
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ================= Helpers ================= */
const $ = (s) => document.querySelector(s);
const t = (k) => (I18N[state.settings.lang] || I18N.ar)[k] ?? k;
const isAr = () => state.settings.lang === 'ar';
const locale = () => (isAr() ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB');
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function pad(n) { return String(n).padStart(2, '0'); }
function keyOf(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function todayKey() { return keyOf(new Date()); }
function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(k, n) { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); }

function totals(key) {
  const d = day(key);
  const eaten = d.food.reduce((a, f) => a + f.cal * (f.qty || 1), 0);
  const burned = d.act.reduce((a, x) => a + x.cal, 0);
  return { eaten, burned, net: eaten - burned, has: d.food.length + d.act.length > 0 };
}
function status(key) {
  const tt = totals(key);
  if (!tt.has) return 'empty';
  const g = state.settings.goalCal;
  if (tt.net <= g) return 'good';
  if (tt.net <= g * 1.1) return 'warn';
  return 'bad';
}
const STATUS_ICON = { good: '✅', warn: '⚠️', bad: '⛔', empty: '•' };

function dayName(key) {
  if (key === todayKey()) return t('today');
  if (key === addDays(todayKey(), -1)) return t('yesterday');
  return t('days')[parseKey(key).getDay()];
}
function longDate(key) {
  return parseKey(key).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (el.hidden = true), 1800);
}

/* Tooltip */
const tip = $('#tooltip');
function showTip(html, ev) {
  tip.innerHTML = html; tip.hidden = false;
  const r = tip.getBoundingClientRect();
  let x = ev.clientX + 14, y = ev.clientY + 14;
  if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14;
  if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 14;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
function hideTip() { tip.hidden = true; }
function bindTip(el, html) {
  el.addEventListener('mousemove', (e) => showTip(html, e));
  el.addEventListener('mouseleave', hideTip);
}

/* ================= i18n ================= */
function applyLang() {
  document.documentElement.lang = state.settings.lang;
  document.documentElement.dir = isAr() ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
  $('#langToggle').textContent = isAr() ? 'EN' : 'عربي';
  $('#foodQty').title = t('qty');
  $('#prevDay').textContent = isAr() ? '›' : '‹';
  $('#nextDay').textContent = isAr() ? '‹' : '›';
  $('#prevMonth').textContent = isAr() ? '›' : '‹';
  $('#nextMonth').textContent = isAr() ? '‹' : '›';
  document.title = t('appName');
  // meals select
  const sel = $('#foodMeal'); const cur = sel.value || guessMeal();
  sel.innerHTML = MEALS.map((m) => `<option value="${m}">${t(m)}</option>`).join('');
  sel.value = cur;
  // datalists + chips
  const lang = state.settings.lang;
  $('#foodList').innerHTML = FOODS.map((f) => `<option value="${esc(f[lang])}">${f.cal} ${t('kcal')}</option>`).join('');
  $('#actList').innerHTML = ACTIVITIES.map((a) => `<option value="${esc(a[lang])}"></option>`).join('');
  $('#foodChips').innerHTML = FOODS.slice(0, 8).map((f, i) => `<button type="button" class="chip" data-food="${i}">${esc(f[lang])} · ${f.cal}</button>`).join('');
  $('#actChips').innerHTML = ACTIVITIES.slice(0, 8).map((a, i) => `<button type="button" class="chip burn" data-act="${i}">${esc(a[lang])}</button>`).join('');
}
function guessMeal() {
  const h = new Date().getHours();
  return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 21 ? 'dinner' : 'snack';
}

/* ================= Dashboard ================= */
function renderDashboard() {
  const k = currentDate;
  $('#dayTitle').textContent = `${dayName(k)} · ${longDate(k)}`;
  $('#datePicker').value = k;
  $('#nextDay').disabled = k >= todayKey();

  const tt = totals(k), g = state.settings.goalCal, gb = state.settings.goalBurn;
  $('#kEaten').textContent = fmt(tt.eaten);
  $('#kBurned').textContent = fmt(tt.burned);
  $('#kNet').textContent = fmt(tt.net);
  $('#kGoal').textContent = fmt(g);

  const remaining = g - tt.net;
  $('#ringValue').textContent = fmt(Math.abs(remaining));
  $('#ringLabel').textContent = remaining >= 0 ? t('remaining') : t('over');

  const st = status(k);
  const pill = $('#dayStatus');
  pill.className = 'status-pill st-' + st;
  let msg = t('st' + st[0].toUpperCase() + st.slice(1) + 'Msg');
  if (gb > 0 && tt.burned >= gb) msg += ' · ' + t('burnGoalHit');
  pill.textContent = msg;

  renderRing(tt, st);
  renderMealBar(k);
  renderWeek(k);
  renderItems(k);
}

function arc(cx, cy, r, frac) {
  frac = Math.max(0, Math.min(0.9999, frac));
  const a = frac * 2 * Math.PI - Math.PI / 2;
  const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
  return `M ${cx} ${cy - r} A ${r} ${r} 0 ${frac > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}`;
}
function renderRing(tt, st) {
  const g = state.settings.goalCal, gb = state.settings.goalBurn || 1;
  const colorVar = { good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)', empty: 'var(--eat)' }[st];
  const f1 = Math.max(0, tt.net) / g, f2 = tt.burned / gb;
  const svg = $('#ring');
  svg.innerHTML = `
    <circle cx="100" cy="100" r="84" class="ring-track" stroke-width="16"/>
    ${f1 > 0 ? `<path d="${arc(100, 100, 84, f1)}" stroke="${colorVar}" stroke-width="16" fill="none" stroke-linecap="round" class="ring-arc" id="r1"/>` : ''}
    <circle cx="100" cy="100" r="62" class="ring-track" stroke-width="12"/>
    ${f2 > 0 ? `<path d="${arc(100, 100, 62, f2)}" stroke="var(--burn)" stroke-width="12" fill="none" stroke-linecap="round" class="ring-arc" id="r2"/>` : ''}`;
  svg.style.transform = isAr() ? 'scaleX(-1)' : '';
  const r1 = svg.querySelector('#r1'), r2 = svg.querySelector('#r2');
  if (r1) bindTip(r1, `<b>${t('net')}</b>: ${fmt(tt.net)} / ${fmt(g)} ${t('kcal')} (${Math.round(f1 * 100)}%)`);
  if (r2) bindTip(r2, `<b>${t('burned')}</b>: ${fmt(tt.burned)} / ${fmt(state.settings.goalBurn)} ${t('kcal')} (${Math.round(f2 * 100)}%)`);
}

const MEAL_COLOR = { breakfast: 'var(--m1)', lunch: 'var(--m2)', dinner: 'var(--m3)', snack: 'var(--m4)' };
function renderMealBar(k) {
  const d = day(k);
  const sums = Object.fromEntries(MEALS.map((m) => [m, 0]));
  d.food.forEach((f) => (sums[f.meal || 'snack'] += f.cal * (f.qty || 1)));
  const total = Object.values(sums).reduce((a, b) => a + b, 0);
  const bar = $('#mealBar');
  if (!total) {
    bar.innerHTML = `<div class="empty-bar">${t('noData')}</div>`;
  } else {
    bar.innerHTML = MEALS.filter((m) => sums[m] > 0).map((m) =>
      `<div class="seg" data-m="${m}" style="flex:${sums[m]};background:${MEAL_COLOR[m]}">${sums[m] / total > 0.12 ? Math.round((sums[m] / total) * 100) + '%' : ''}</div>`).join('');
    bar.querySelectorAll('.seg').forEach((s) => {
      const m = s.dataset.m;
      bindTip(s, `<b>${t(m)}</b><br>${fmt(sums[m])} ${t('kcal')} · ${Math.round((sums[m] / total) * 100)}%`);
    });
  }
  $('#mealLegend').innerHTML = MEALS.map((m) =>
    `<span><i class="sw" style="background:${MEAL_COLOR[m]}"></i>${t(m)} <b>${fmt(sums[m])}</b></span>`).join('');
}

function renderWeek(endKey) {
  const keys = Array.from({ length: 7 }, (_, i) => addDays(endKey, i - 6));
  const data = keys.map((k) => ({ k, ...totals(k) }));
  const g = state.settings.goalCal;
  const max = Math.max(g * 1.15, ...data.map((d) => Math.max(d.eaten, d.burned))) || 1;
  const W = 520, H = 220, padT = 14, padB = 34, padX = 40;
  const plotH = H - padT - padB, colW = (W - padX * 2) / 7, bw = Math.min(18, colW / 3);
  const y = (v) => padT + plotH - (v / max) * plotH;
  const xCol = (i) => (isAr() ? W - padX - colW * (i + 1) : padX + colW * i);
  const ticks = niceTicks(max);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="weeksvg" role="img">`;
  ticks.forEach((v) => {
    s += `<line x1="${padX}" x2="${W - padX}" y1="${y(v)}" y2="${y(v)}" class="grid"/>`;
    s += `<text x="${isAr() ? W - padX + 6 : padX - 6}" y="${y(v) + 4}" class="axis" text-anchor="${isAr() ? 'start' : 'end'}">${fmt(v)}</text>`;
  });
  const bar = (x, v, cls) => {
    const h = Math.max(0, (v / max) * plotH);
    if (h < 1) return '';
    const r = Math.min(4, h);
    const top = padT + plotH - h;
    return `<path class="${cls}" d="M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${top + h}Z"/>`;
  };
  data.forEach((d, i) => {
    const cx = xCol(i) + colW / 2;
    const x1 = isAr() ? cx + 1 : cx - bw - 1, x2 = isAr() ? cx - bw - 1 : cx + 1;
    const sel = d.k === endKey ? ' sel' : '';
    s += `<g class="col${sel}" data-k="${d.k}"><rect x="${xCol(i)}" y="${padT}" width="${colW}" height="${plotH + padB}" class="hit"/>`;
    s += bar(x1, d.eaten, 'b-eat') + bar(x2, d.burned, 'b-burn');
    s += `<text x="${cx}" y="${H - 12}" class="axis${sel}" text-anchor="middle">${t('daysShort')[parseKey(d.k).getDay()]} ${parseKey(d.k).getDate()}</text></g>`;
  });
  s += `<line x1="${padX}" x2="${W - padX}" y1="${y(g)}" y2="${y(g)}" class="goal-line"/>`;
  s += `<line x1="${padX}" x2="${W - padX}" y1="${y(0)}" y2="${y(0)}" class="base"/></svg>`;
  const el = $('#weekChart'); el.innerHTML = s;
  el.querySelectorAll('.col').forEach((c) => {
    const d = data.find((x) => x.k === c.dataset.k);
    bindTip(c, `<b>${dayName(d.k)} · ${longDate(d.k)}</b><br>${t('eaten')}: ${fmt(d.eaten)}<br>${t('burned')}: ${fmt(d.burned)}<br>${t('net')}: ${fmt(d.net)} ${STATUS_ICON[status(d.k)]}`);
    c.addEventListener('click', () => { currentDate = d.k; hideTip(); renderDashboard(); });
  });
}
function niceTicks(max) {
  const step = [100, 200, 250, 500, 1000, 2000].find((s) => max / s <= 5) || 5000;
  const out = []; for (let v = 0; v <= max; v += step) out.push(v); return out;
}

function renderItems(k) {
  const d = day(k);
  $('#foodItems').innerHTML = d.food.length ? d.food.map((f) => `
    <li><span class="dot" style="background:${MEAL_COLOR[f.meal] || MEAL_COLOR.snack}"></span>
      <span class="iname">${esc(f.name)}${(f.qty || 1) !== 1 ? ` <small>×${f.qty}</small>` : ''}<small class="muted"> · ${t(f.meal || 'snack')}</small></span>
      <b>${fmt(f.cal * (f.qty || 1))}</b>
      <button class="del" data-type="food" data-id="${f.id}" title="${t('delete')}">✕</button></li>`).join('')
    : `<li class="empty">${t('noFood')}</li>`;
  $('#actItems').innerHTML = d.act.length ? d.act.map((a) => `
    <li><span class="dot" style="background:var(--burn)"></span>
      <span class="iname">${esc(a.name)}${a.min ? `<small class="muted"> · ${a.min} ${t('min')}</small>` : ''}</span>
      <b dir="ltr">−${fmt(a.cal)}</b>
      <button class="del" data-type="act" data-id="${a.id}" title="${t('delete')}">✕</button></li>`).join('')
    : `<li class="empty">${t('noAct')}</li>`;
}

/* ================= History ================= */
function renderHistory() {
  const [Y, M] = calMonth.split('-').map(Number);
  const first = new Date(Y, M - 1, 1);
  $('#monthTitle').textContent = first.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
  $('#nextMonth').disabled = calMonth >= todayKey().slice(0, 7);
  const daysIn = new Date(Y, M, 0).getDate();
  let html = t('daysShort').map((d) => `<div class="cal-dow">${d}</div>`).join('');
  for (let i = 0; i < first.getDay(); i++) html += '<div class="cal-cell blank"></div>';
  const tk = todayKey();
  for (let d = 1; d <= daysIn; d++) {
    const k = `${calMonth}-${pad(d)}`;
    const st = status(k), tt = totals(k), future = k > tk;
    html += `<button class="cal-cell st-${st}${k === tk ? ' is-today' : ''}${future ? ' future' : ''}" data-k="${k}" ${future ? 'disabled' : ''}>
      <span class="cal-d">${d}</span>${tt.has ? `<span class="cal-n">${fmt(tt.net)}</span><span class="cal-i">${STATUS_ICON[st]}</span>` : ''}</button>`;
  }
  const cal = $('#calendar'); cal.innerHTML = html;
  cal.querySelectorAll('.cal-cell[data-k]').forEach((c) => {
    const k = c.dataset.k, tt = totals(k);
    if (tt.has) bindTip(c, `<b>${longDate(k)}</b><br>${t('eaten')}: ${fmt(tt.eaten)}<br>${t('burned')}: ${fmt(tt.burned)}<br>${t('net')}: ${fmt(tt.net)} · ${t('st' + cap(status(k)))}`);
    c.addEventListener('click', () => openDay(k));
  });

  // month stats
  const mk = Object.keys(state.days).filter((k) => k.startsWith(calMonth) && totals(k).has);
  const n = mk.length;
  const good = mk.filter((k) => status(k) === 'good').length;
  const avgE = n ? mk.reduce((a, k) => a + totals(k).eaten, 0) / n : 0;
  const avgB = n ? mk.reduce((a, k) => a + totals(k).burned, 0) / n : 0;
  $('#monthStats').innerHTML = [
    ['📅', n, t('daysLogged'), 'k-goal'], ['✅', good, t('daysGood'), 'k-good'],
    ['🍽️', fmt(avgE), t('avgEaten'), 'k-eat'], ['🏃', fmt(avgB), t('avgBurned'), 'k-burn'],
    ['🔥', streak(), t('streak'), 'k-net'],
  ].map(([i, v, l, c]) => `<div class="kpi ${c}"><div class="kpi-ico">${i}</div><div><div class="kpi-num">${v}</div><div class="kpi-lbl">${l}</div></div></div>`).join('');

  // all days list
  const all = Object.keys(state.days).filter((k) => totals(k).has).sort().reverse();
  const g = state.settings.goalCal;
  $('#dayList').innerHTML = all.length ? all.map((k) => {
    const tt = totals(k), st = status(k);
    const pct = Math.min(100, (Math.max(0, tt.net) / (g * 1.3)) * 100), gp = (g / (g * 1.3)) * 100;
    return `<li><button class="dayrow st-${st}" data-k="${k}">
      <span class="dr-date"><b>${dayName(k)}</b><small>${longDate(k)}</small></span>
      <span class="dr-nums"><span>🍽️ ${fmt(tt.eaten)}</span><span>🏃 ${fmt(tt.burned)}</span><span>⚖️ <b>${fmt(tt.net)}</b></span></span>
      <span class="dr-bar"><i style="width:${pct}%"></i><em style="inset-inline-start:${gp}%"></em></span>
      <span class="dr-st">${STATUS_ICON[st]} ${t('st' + cap(st))}</span></button></li>`;
  }).join('') : `<li class="empty">${t('noData')}</li>`;
  $('#dayList').querySelectorAll('.dayrow').forEach((b) => b.addEventListener('click', () => openDay(b.dataset.k)));
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
function streak() {
  let k = todayKey(), n = 0;
  if (!totals(k).has) k = addDays(k, -1);
  while (status(k) === 'good') { n++; k = addDays(k, -1); }
  return n;
}
function openDay(k) { currentDate = k; hideTip(); switchView('dashboard'); window.scrollTo({ top: 0, behavior: 'smooth' }); }

/* ================= Views ================= */
function switchView(v) {
  document.querySelectorAll('.view').forEach((el) => el.classList.toggle('active', el.id === 'view-' + v));
  document.querySelectorAll('.tab').forEach((el) => el.classList.toggle('active', el.dataset.view === v));
  if (v === 'dashboard') renderDashboard();
  if (v === 'history') { calMonth = currentDate.slice(0, 7); renderHistory(); }
  if (v === 'settings') { $('#goalCal').value = state.settings.goalCal; $('#goalBurn').value = state.settings.goalBurn; }
}
function render() {
  const v = document.querySelector('.tab.active').dataset.view;
  if (v === 'dashboard') renderDashboard(); else if (v === 'history') renderHistory();
}

/* ================= Events ================= */
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.view)));
$('#langToggle').addEventListener('click', () => { state.settings.lang = isAr() ? 'en' : 'ar'; save(); applyLang(); render(); });
$('#prevDay').addEventListener('click', () => { currentDate = addDays(currentDate, -1); renderDashboard(); });
$('#nextDay').addEventListener('click', () => { if (currentDate < todayKey()) { currentDate = addDays(currentDate, 1); renderDashboard(); } });
$('#todayBtn').addEventListener('click', () => { currentDate = todayKey(); renderDashboard(); });
$('#datePicker').addEventListener('change', (e) => { if (e.target.value) { currentDate = e.target.value; renderDashboard(); } });
$('#prevMonth').addEventListener('click', () => { calMonth = shiftMonth(calMonth, -1); renderHistory(); });
$('#nextMonth').addEventListener('click', () => { calMonth = shiftMonth(calMonth, 1); renderHistory(); });
function shiftMonth(m, n) { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }

function findFood(name) { return FOODS.find((f) => f.ar === name || f.en === name); }
function findAct(name) { return ACTIVITIES.find((a) => a.ar === name || a.en === name); }

$('#foodName').addEventListener('input', (e) => { const f = findFood(e.target.value); if (f) $('#foodCal').value = f.cal; });
$('#actName').addEventListener('input', updateActCal);
$('#actMin').addEventListener('input', updateActCal);
function updateActCal() {
  const a = findAct($('#actName').value), m = +$('#actMin').value;
  if (a && m) $('#actCal').value = Math.round(a.perMin * m);
}
$('#foodChips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-food]'); if (!b) return;
  const f = FOODS[b.dataset.food];
  $('#foodName').value = f[state.settings.lang]; $('#foodCal').value = f.cal; $('#foodCal').focus();
});
$('#actChips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  $('#actName').value = ACTIVITIES[b.dataset.act][state.settings.lang];
  if (!$('#actMin').value) $('#actMin').value = 30;
  updateActCal(); $('#actMin').focus();
});

$('#foodForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#foodName').value.trim(), cal = +$('#foodCal').value, qty = +$('#foodQty').value || 1;
  if (!name || !(cal >= 0)) return;
  ensureDay(currentDate).food.push({ id: uid(), name, cal, qty, meal: $('#foodMeal').value, t: Date.now() });
  save(); e.target.reset(); $('#foodQty').value = 1; $('#foodMeal').value = guessMeal();
  toast(t('added')); renderDashboard();
});
$('#actForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#actName').value.trim(), cal = +$('#actCal').value, min = +$('#actMin').value || 0;
  if (!name || !(cal >= 0)) return;
  ensureDay(currentDate).act.push({ id: uid(), name, cal, min, t: Date.now() });
  save(); e.target.reset(); toast(t('added')); renderDashboard();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('.del'); if (!b) return;
  const d = ensureDay(currentDate);
  d[b.dataset.type] = d[b.dataset.type].filter((x) => x.id !== b.dataset.id);
  if (!d.food.length && !d.act.length) delete state.days[currentDate];
  save(); toast(t('deleted')); renderDashboard();
});

$('#saveGoals').addEventListener('click', () => {
  const g = +$('#goalCal').value, b = +$('#goalBurn').value;
  if (g >= 500) state.settings.goalCal = g;
  if (b >= 0) state.settings.goalBurn = b;
  save(); toast(t('saved'));
});
$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `calories-backup-${todayKey()}.json`; a.click();
  URL.revokeObjectURL(a.href);
});
$('#importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data.days || !data.settings) throw new Error('bad');
    state.days = data.days; state.settings = { ...state.settings, ...data.settings };
    save(); applyLang(); toast(t('imported'));
  } catch { toast(t('importErr')); }
  e.target.value = '';
});

/* ================= Init ================= */
applyLang();
renderDashboard();
