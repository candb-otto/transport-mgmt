/* Otto Transport Management System - screens (vanilla JavaScript). No keys or data live here. */
(function () {
  'use strict';

  const API = (function () {
    try { const o = localStorage.getItem('tm_api'); if (o) return o; } catch (e) { /* ignore */ }
    return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8789' : 'https://transport-mgmt-api.candb-otto.workers.dev';
  })();
  const XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js';

  // ------------------------------------------------------------ icons (24px line icons)
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    bus: '<rect x="4" y="3" width="16" height="14" rx="2.5"/><path d="M4 10h16M8 3v7M16 3v7"/><path d="M6 17v3M18 17v3"/><circle cx="8" cy="13.5" r=".9"/><circle cx="16" cy="13.5" r=".9"/>',
    idCard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.5-1.6 1.7-2.5 3.2-2.5s2.7.9 3.2 2.5M14.5 10h4M14.5 13.5h3"/>',
    store: '<path d="M4 9.5V20h16V9.5"/><path d="M3 9.5 5 4h14l2 5.5c0 1.4-1.2 2.5-2.6 2.5S15.8 10.9 15.8 9.5c0 1.4-1.2 2.5-2.6 2.5h-2.4c-1.4 0-2.6-1.1-2.6-2.5 0 1.4-1.2 2.5-2.6 2.5S3 10.9 3 9.5z"/><path d="M10 20v-5h4v5"/>',
    fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M4 10h10"/><path d="M14 8h2a2 2 0 0 1 2 2v6.5a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8.5a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7H16"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    glass: '<path d="M7 3h10l-1 7a4 4 0 0 1-8 0z"/><path d="M12 14v6M8.5 21h7"/>',
    food: '<path d="M5 3v8a2 2 0 0 0 2 2v8M9 3v8a2 2 0 0 1-2 2M7 3v6"/><path d="M17 21V3c-2 1-3 3.5-3 7v4h3"/>',
    wrench: '<path d="M14.5 5.5a4 4 0 0 0-5 5L3.5 16.5a2.1 2.1 0 0 0 3 3l6-6a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z"/>',
    tyre: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>',
    battery: '<rect x="3" y="7" width="16" height="11" rx="2"/><path d="M19 10.5h2v4h-2M7 12.5h4M9 10.5v4M14 12.5h2"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>',
    wallet: '<path d="M4 7a2 2 0 0 1 2-2h12v4"/><path d="M4 7v11a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.2"/>',
    crash: '<path d="M12 3 2 20h20z"/><path d="M12 10v4.5M12 17.5v.01"/>',
    gavel: '<path d="m14 4 6 6M11 7l6 6M8.5 9.5l6 6M12.5 5.5l-6 6 3 3 6-6"/><path d="M3 21h9"/>',
    toll: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h4M7 14h7"/><circle cx="17" cy="12" r="1.6"/>',
    chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
    upload: '<path d="M12 15V4M7 9l5-5 5 5"/><path d="M4 18v2h16v-2"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 18v2h16v-2"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    key: '<circle cx="7.5" cy="15.5" r="4"/><path d="m10.5 12.5 9-9M16 6l3 3M14 8l2 2"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.7-1.3"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    login: '<path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/><path d="M10 17l5-5-5-5M15 12H3"/>',
    logout: '<path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    check: '<path d="m4.5 12.5 5 5 10-11"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L3 9"/><path d="M3 4v5h5M4 13a8 8 0 0 0 14.6 4.5L21 15"/><path d="M21 20v-5h-5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronLeft: '<path d="m15 6-6 6 6 6"/>',
    chevronRight: '<path d="m9 6 6 6-6 6"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4.5M12 17.5v.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.01"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    database: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    loader: '<path d="M12 3a9 9 0 1 0 9 9"/>',
    sheet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 9v12"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  };
  const icon = (n, cls) => '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || P.info) + '</svg>';
  function hydrate(root) { (root || document).querySelectorAll('[data-icon]').forEach(el => { if (!el.firstElementChild) el.innerHTML = icon(el.dataset.icon); }); }

  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
  };
  const splitList = v => Array.isArray(v) ? v : String(v || '').split(',').map(s => s.trim()).filter(Boolean);
  const fmtNum = v => (v === '' || v === undefined || v === null || isNaN(Number(v))) ? '-' : Number(v).toLocaleString('en-IN');
  const fmtDate = v => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : (v || ''); };
  const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const daysTo = iso => { if (!/^\d{4}-\d{2}-\d{2}/.test(String(iso || ''))) return null; return Math.round((Date.parse(String(iso).slice(0, 10)) - Date.parse(todayIso())) / 86400000); };

  const S = { token: store.get('tm_token'), user: null, schema: null, order: [], data: {}, imports: [], problems: [], lists: {}, route: '' };

  // ------------------------------------------------------------ roles
  const role = () => (S.user && S.user.Role) || '';
  const isSuper = () => role() === 'Super Admin';
  const isAdmin = () => isSuper() || role() === 'Admin';
  const canView = () => !!S.user && role() !== 'User';
  const canEdit = tab => tab === 'Users' ? isSuper() : isAdmin();

  // ------------------------------------------------------------ API
  async function api(path, body) {
    let r;
    try {
      r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, S.token ? { Authorization: 'Bearer ' + S.token } : {}), body: body ? JSON.stringify(body) : undefined });
    } catch (e) { throw new Error('Cannot reach the server. Check your internet connection and try again.'); }
    const j = await r.json().catch(() => ({ ok: false, error: 'Unexpected reply from the server (' + r.status + ').' }));
    if (r.status === 401 && path !== '/api/login' && path !== '/api/password') { logout(j.error); throw new Error(j.error); }
    if (j.code === 'MUST_CHANGE') { showPwForm(true); throw new Error(j.error); }
    if (!j.ok) { const e = new Error(j.error || 'Something went wrong.'); e.code = j.code; e.extra = j.extra; throw e; }
    return j;
  }
  let xlsxP = null;
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (!xlsxP) xlsxP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = XLSX_URL; s.onload = () => res(window.XLSX); s.onerror = () => { xlsxP = null; rej(new Error('Could not load the Excel reader. Check your internet connection.')); }; document.head.appendChild(s); });
    return xlsxP;
  }

  // ------------------------------------------------------------ toast + dialog
  function toast(msg, err) {
    const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : '');
    t.innerHTML = icon(err ? 'alert' : 'check') + '<span>' + esc(msg) + '</span>';
    $('#toasts').appendChild(t); setTimeout(() => t.remove(), err ? 6000 : 3200);
  }
  function dialog(html, onOpen) {
    const w = $('#dialogWrap'), d = $('#dialog');
    d.innerHTML = html; hydrate(d); w.hidden = false;
    const close = () => { w.hidden = true; d.innerHTML = ''; };
    d.querySelectorAll('[data-dclose]').forEach(b => b.addEventListener('click', close));
    if (onOpen) onOpen(d, close);
    const f = d.querySelector('input,button'); if (f) f.focus();
    return close;
  }

  // ------------------------------------------------------------ login screens
  function showAuth() { $('#app').hidden = true; $('#auth').hidden = false; }
  function showLogin(msg) {
    showAuth(); $('#pwForm').hidden = true; $('#loginForm').hidden = false;
    const e = $('#loginError'); e.hidden = !msg; e.textContent = msg || '';
    setTimeout(() => $('#loginForm [name=username]').focus(), 30);
  }
  function showPwForm(forced) {
    showAuth(); $('#loginForm').hidden = true; $('#pwForm').hidden = false; $('#pwForm').reset(); $('#pwError').hidden = true;
    $('#pwIntro').textContent = forced ? 'Your password was set by your Super Admin. Please choose your own password before you continue.' : 'Choose a new password.';
  }
  function logout(msg) {
    S.token = null; S.user = null; store.set('tm_token', null);
    showLogin(msg && !/log in\.?$/i.test(msg) ? msg : '');
  }
  $('#loginForm').addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = ev.target, b = f.querySelector('[type=submit]'), err = $('#loginError');
    err.hidden = true;
    if (!f.username.value.trim() || !f.password.value) { err.textContent = 'Please enter your username and password.'; err.hidden = false; return; }
    b.disabled = true; b.innerHTML = icon('loader', 'spin-i') + 'Signing in...';
    try {
      const r = await api('/api/login', { username: f.username.value, password: f.password.value });
      S.token = r.token; store.set('tm_token', r.token); S.user = r.user; f.password.value = '';
      if (r.user.MustChangePassword) { showPwForm(true); $('#pwForm [name=oldPassword]').focus(); }
      else await startApp();
    } catch (e) { err.textContent = e.message; err.hidden = false; }
    finally { b.disabled = false; b.innerHTML = icon('login') + 'Sign in'; }
  });
  $('#pwForm').addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = ev.target, err = $('#pwError'), b = f.querySelector('[type=submit]');
    err.hidden = true;
    const msg = pwCheck(f.oldPassword.value, f.newPassword.value, f.confirm.value);
    if (msg) { err.textContent = msg; err.hidden = false; return; }
    b.disabled = true;
    try {
      const r = await api('/api/password', { oldPassword: f.oldPassword.value, newPassword: f.newPassword.value });
      S.token = r.token; store.set('tm_token', r.token); S.user = r.user;
      toast('Password saved.'); await startApp();
    } catch (e) { err.textContent = e.message; err.hidden = false; }
    finally { b.disabled = false; }
  });
  function pwCheck(o, n, c) {
    if (!o || !n) return 'Please fill in all the fields.';
    if (n.length < 8) return 'The new password must have at least 8 characters.';
    if (n !== c) return 'The two new passwords do not match.';
    return '';
  }
  document.querySelectorAll('[data-eye]').forEach(btn => btn.addEventListener('click', () => {
    const inp = btn.parentElement.querySelector('input'), show = inp.type === 'password';
    inp.type = show ? 'text' : 'password'; btn.innerHTML = icon(show ? 'eyeOff' : 'eye'); btn.title = show ? 'Hide password' : 'Show password';
  }));
  document.addEventListener('click', ev => { if (ev.target.closest('[data-logout]')) { closeMenu(); logout(); } });

  // ------------------------------------------------------------ app start
  async function startApp() {
    $('#auth').hidden = true; $('#app').hidden = false;
    $('#content').innerHTML = '<div class="loading">' + icon('loader') + 'Loading...</div>';
    try { await loadData(); }
    catch (e) {
      if (!S.token || !$('#auth').hidden) return;
      $('#content').innerHTML = '<div class="card empty">' + icon('alert') + '<p>' + esc(e.message) + '</p><button class="btn" id="retry">' + icon('refresh') + 'Try again</button></div>'; const r = $('#retry'); if (r) r.onclick = startApp; return; }
    const u = S.user, initials = (u.FullName || u.Username).split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    $('#avatar').textContent = initials; $('#userName').textContent = u.FullName || u.Username;
    $('#menuName').textContent = u.FullName || u.Username; $('#menuRole').textContent = u.Role + ' · ' + u.Username;
    buildNav(); route();
  }
  async function loadData(fresh) {
    const r = await api('/api/data' + (fresh ? '?fresh=1' : ''));
    S.user = r.user; S.schema = r.schema; S.order = r.order; S.data = r.data; S.imports = r.imports || []; S.problems = r.problems || []; S.filesOn = !!r.filesOn;
    const b = $('#banner');
    b.hidden = !S.problems.length;
    b.innerHTML = S.problems.length ? icon('alert') + '<div><strong>Please check the Google Sheet:</strong><br>' + S.problems.map(esc).join('<br>') + '</div>' : '';
  }

  // ------------------------------------------------------------ navigation
  // Screens that arrive in later phases are shown as "Soon" so the team can see the whole menu.
  const SOON = {
    trips: { label: 'Trips', icon: 'route', screen: 'Trips', phase: 'Phase 2', text: 'Daily trip entry: start km filled from the vehicle\'s last end km, missed km recorded automatically, passenger count for buses, monthly running km.' },
    fuel: { label: 'Fuel', icon: 'fuel', screen: 'Fuel', phase: 'Phase 3', text: 'Fuel entry with product, bunk price list, automatic KMPL and bunk-wise rate comparison.' },
    cleaning: { label: 'Bus Cleaning', icon: 'sparkle', screen: 'Bus Cleaning', phase: 'Phase 4', text: 'Daily cleaned Yes/No per bus and the monthly driver-wise cleaning payment.' },
    alcohol: { label: 'Alcohol Check', icon: 'glass', screen: 'Alcohol Check', phase: 'Phase 4', text: 'Daily Pass / Fail for the active drivers; a fail can be linked to a disciplinary action.' },
    halt: { label: 'Halt Allowance', icon: 'food', screen: 'Halt Allowance', phase: 'Phase 4', text: 'Halt / food allowance entries, fixed or manual amount (set in App Settings).' },
    maintenance: { label: 'Maintenance', icon: 'wrench', screen: 'Maintenance', phase: 'Phase 3', text: 'Bills per vehicle or "All Vehicles", spare + labour, odometer at service, bill photo.' },
    tyres: { label: 'Tyres', icon: 'tyre', screen: 'Tyres', phase: 'Phase 5', text: 'Tyre master, retreads, fitting positions and km run per tyre across its lives.' },
    batteries: { label: 'Batteries', icon: 'battery', screen: 'Batteries', phase: 'Phase 5', text: 'Battery master and changes; shown in the per-vehicle asset view.' },
    documents: { label: 'Documents', icon: 'file', screen: 'Documents', phase: 'Phase 4', text: 'FC, permit, insurance, road tax, pollution with expiry alerts (red / orange / yellow).' },
    ot: { label: 'Driver OT', icon: 'timer', screen: 'Driver OT', phase: 'Phase 6', text: 'OT entry on km or time basis with the slab amount filled from OT Slabs; month-end summary.' },
    salary: { label: 'Salary Upload', icon: 'wallet', phase: 'Phase 6', text: 'Monthly driver salary from the fixed Excel template, matched by employee ID.' },
    accidents: { label: 'Accidents', icon: 'crash', screen: 'Accidents', phase: 'Phase 6', text: 'Accident records: date, driver, vehicle, what happened and action taken.' },
    discipline: { label: 'Disciplinary Actions', icon: 'gavel', screen: 'Disciplinary Actions', phase: 'Phase 6', text: 'Warnings and suspensions, linked to failed alcohol checks.' },
    fastag: { label: 'FASTag', icon: 'toll', phase: 'Phase 6', text: 'Upload of the FASTag statement, matched to vehicles; toll cost added to vehicle cost.' },
    reports: { label: 'Reports', icon: 'chart', phase: 'Phase 7', text: 'Vehicle cost per km, running km, downtime, idle days, driver scorecard, service due, monthly summaries with print and download.' },
  };
  function navModel() {
    const mine = s => canView() || (s.screen && S.user.Screens.includes(s.screen));
    const soon = keys => keys.filter(k => mine(SOON[k])).map(k => ({ href: '#/soon/' + k, label: SOON[k].label, icon: SOON[k].icon, soon: true }));
    const real = (k, href) => mine(SOON[k]) ? [{ href, label: SOON[k].label, icon: SOON[k].icon }] : [];
    const has = sc => canView() || S.user.Screens.includes(sc);
    const trips = real('trips', '#/trips').concat(real('fuel', '#/fuel'), has('Bus Cleaning') || has('Alcohol Check') ? [{ href: '#/checks', label: 'Daily Check', icon: 'sparkle' }] : [], real('halt', '#/halt'));
    const m = [{ items: [{ href: '#/home', label: 'Dashboard', icon: 'home' }].concat(has('Documents') ? [{ href: '#/alerts', label: 'Expiry Alerts', icon: 'bell' }] : []) },
      { group: 'Daily Entries', items: trips },
      { group: 'Maintenance and Assets', items: real('maintenance', '#/maintenance').concat(real('documents', '#/documents'), soon(['tyres', 'batteries'])) },
      { group: 'Drivers', items: soon(['ot'].concat(isAdmin() ? ['salary'] : [], ['accidents', 'discipline'])) }];
    if (isAdmin()) m.push({ group: 'Uploads', items: [{ href: '#/upload', label: 'Upload Data', icon: 'upload' }].concat(soon(['fastag'])) });
    if (canView()) {
      m.push({ group: 'Reports', items: [{ href: '#/trips/running', label: 'Running KM', icon: 'chart' }, { href: '#/trips/missed', label: 'Missed KM', icon: 'alert' }, { href: '#/fuel/kmpl', label: 'KMPL', icon: 'fuel' }, { href: '#/fuel/bunks', label: 'Bunk Rates', icon: 'store' }, { href: '#/fuel/rates', label: 'Fuel Price List', icon: 'sheet' }, { href: '#/maintenance/summary', label: 'Maintenance Cost', icon: 'wrench' }, { href: '#/checks/report', label: 'Cleaning & Alcohol', icon: 'sparkle' }, { href: '#/halt/summary', label: 'Halt Summary', icon: 'food' }].concat(soon(['reports'])) });
      m.push({ group: 'Masters', items: S.order.filter(t => S.schema[t].group === 'Masters').map(t => ({ href: '#/m/' + t, label: S.schema[t].title, icon: S.schema[t].icon })) });
    }
    if (isAdmin()) m.push({ group: 'Settings and Users', items: [{ href: '#/m/Settings', label: 'App Settings', icon: 'sliders' }].concat(isSuper() ? [{ href: '#/m/Users', label: 'Users', icon: 'users' }] : []) });
    return m.filter(g => g.items.length);
  }
  const navShut = () => { try { return JSON.parse(store.get('tm_nav_shut') || '{}'); } catch (e) { return {}; } };
  function buildNav() {
    const nav = $('#sideNav'), shut = navShut();
    nav.innerHTML = navModel().map(g => {
      const items = g.items.map(i => '<a class="nav-btn' + (i.soon ? ' soon' : '') + '" href="' + i.href + '" title="' + esc(i.label) + '">' + icon(i.icon) + '<span class="nav-label">' + esc(i.label) + '</span>' + (i.soon ? '<span class="nav-soon">Soon</span>' : '') + '</a>').join('');
      if (!g.group) return items;
      return '<div class="nav-sec' + (shut[g.group] ? ' shut' : '') + '" data-sec="' + esc(g.group) + '"><button type="button" class="nav-group"><span>' + esc(g.group) + '</span>' + icon('chevronDown') + '</button><div class="nav-items">' + items + '</div></div>';
    }).join('');
    nav.querySelectorAll('.nav-group').forEach(b => b.onclick = () => {
      const sec = b.parentElement, name = sec.dataset.sec, sh = navShut();
      sec.classList.toggle('shut'); sh[name] = sec.classList.contains('shut'); store.set('tm_nav_shut', JSON.stringify(sh));
    });
  }
  function markNav() {
    const p = S.route.split('/'), links = [...document.querySelectorAll('#sideNav .nav-btn')].map(a => a.getAttribute('href'));
    const key = links.includes('#/' + S.route) ? '#/' + S.route : '#/' + (p[0] === 'm' || p[0] === 'soon' ? p.slice(0, 2).join('/') : p[0]);
    document.querySelectorAll('#sideNav .nav-btn').forEach(a => {
      const on = a.getAttribute('href') === key;
      a.classList.toggle('on', on);
      const sec = a.closest('.nav-sec'); if (on && sec) sec.classList.remove('shut');
    });
  }
  function setSide(open) {
    $('#app').classList.toggle('side-open', open); store.set('tm_side', open ? '1' : '0');
    $('#menuToggle').title = open ? 'Collapse menu' : 'Expand menu';
  }
  setSide(store.get('tm_side') === '1');
  $('#menuToggle').addEventListener('click', () => {
    if (window.matchMedia('(max-width: 760px)').matches) { $('#app').classList.add('mobile-open'); $('#scrim').hidden = false; }
    else setSide(!$('#app').classList.contains('side-open'));
  });
  $('#scrim').addEventListener('click', closeMobile);
  function closeMobile() { $('#app').classList.remove('mobile-open'); $('#scrim').hidden = true; }
  $('#refreshBtn').addEventListener('click', async () => {
    const b = $('#refreshBtn'); b.classList.add('spin'); b.disabled = true;
    try { await loadData(isAdmin()); route(); toast('Reloaded from the Google Sheet.'); } catch (e) { toast(e.message, true); }
    finally { b.classList.remove('spin'); b.disabled = false; }
  });
  $('#userBtn').addEventListener('click', ev => { ev.stopPropagation(); $('#userMenu').hidden = !$('#userMenu').hidden; });
  function closeMenu() { $('#userMenu').hidden = true; }
  document.addEventListener('click', ev => { if (!ev.target.closest('.user-menu')) closeMenu(); });
  $('[data-action=changePw]').addEventListener('click', () => { closeMenu(); changePwDialog(); });

  window.addEventListener('hashchange', route);
  function route() {
    if (!S.user || !S.schema) return;
    closeMobile();
    const h = location.hash.replace(/^#\/?/, '') || 'home';
    S.route = h;
    const [a, b] = h.split('/');
    const masterOk = a === 'm' && S.schema[b] && (b === 'Users' ? isSuper() : b === 'Settings' ? isAdmin() : canView());
    if (masterOk) renderList(b);
    else if (a === 'soon' && SOON[b]) renderSoon(b);
    else if (TM.pages[a]) { TM.pages[a].apply(null, h.split('/').slice(1)); }
    else { S.route = 'home'; renderHome(); }
    markNav();
    window.scrollTo(0, 0);
  }
  function setTitle(t, crumb) { $('#pageTitle').textContent = t; $('#crumb').textContent = crumb || ''; document.title = t + ' | Transport'; }

  // ------------------------------------------------------------ dashboard
  const setting = (k, def) => { const r = (S.data.Settings || []).find(x => x.Key === k); return r && String(r.Value).trim() !== '' ? r.Value : def; };
  const alertDays = () => ({ orange: Number(setting('DocAlertOrangeDays', 15)) || 15, yellow: Number(setting('DocAlertYellowDays', 30)) || 30 });
  function licenceAlerts(all) {
    const lim = alertDays().yellow;
    return (S.data.Drivers || []).filter(d => d.Active !== 'No' && d.LicenceExpiry).map(d => ({ d, n: daysTo(d.LicenceExpiry) }))
      .filter(x => x.n !== null && (all || x.n <= lim)).sort((a, b) => a.n - b.n);
  }
  // The current document of each active vehicle and type = the one with the latest expiry (a renewal is a new entry).
  function currentDocs() {
    const act = new Set((S.data.Vehicles || []).filter(v => v.Active !== 'No').map(v => v.VehicleID)), cur = new Map();
    (S.data.Documents || []).forEach(d => { if (!act.has(d.VehicleID)) return; const k = d.VehicleID + '|' + d.DocType, o = cur.get(k); if (!o || String(o.ExpiryDate) < String(d.ExpiryDate)) cur.set(k, d); });
    return [...cur.values()];
  }
  function docAlerts(all) {
    const lim = alertDays().yellow;
    return currentDocs().map(d => ({ d, n: daysTo(d.ExpiryDate) })).filter(x => x.n !== null && (all || x.n <= lim)).sort((a, b) => a.n - b.n);
  }
  function expiryPill(iso) {
    const n = daysTo(iso); if (n === null) return '<span class="muted">-</span>';
    const a = alertDays(), cls = n < 0 ? 'bad' : n <= a.orange ? 'warn' : n <= a.yellow ? 'yellow' : 'good';
    const txt = n < 0 ? 'Expired ' + (-n) + ' d ago' : n === 0 ? 'Expires today' : n <= a.yellow ? 'In ' + n + ' days' : fmtDate(iso);
    return '<span class="pill ' + cls + '" title="' + esc(fmtDate(iso)) + '">' + esc(txt) + '</span>';
  }
  function renderHome() {
    setTitle('Dashboard', 'Otto Transport Management System');
    const u = S.user, d = S.data;
    const hour = new Date().getHours(), greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const active = t => (d[t] || []).filter(r => r.Active !== 'No');
    const veh = active('Vehicles'), byType = k => veh.filter(v => v.VehicleType === k).length;
    const tiles = canView() ? [
      ['Vehicles', 'bus', veh.length, 'Active vehicles', byType('Bus') + ' bus · ' + byType('Car') + ' car · ' + byType('Goods Vehicle') + ' goods'],
      ['Drivers', 'idCard', active('Drivers').length, 'Active drivers', active('Drivers').filter(x => x.StayType === 'Hostel').length + ' in hostel'],
      ['Vendors', 'store', active('Vendors').length, 'Vendors', 'Maintenance, tyres, batteries'],
      ['Bunks', 'fuel', active('Bunks').length, 'Fuel bunks', (d.FuelRates || []).length ? (d.FuelRates || []).length + ' rates in the price list' : 'Price list not set'],
    ].map(t => '<a class="tile" href="#/m/' + t[0] + '"><span class="tile-ico">' + icon(t[1]) + '</span><span><b>' + fmtNum(t[2]) + '</b><span>' + esc(t[3]) + '</span><small>' + esc(t[4]) + '</small></span></a>').join('') : '';
    const ad = alertDays(), al = docAlerts().map(x => ({ n: x.n, who: x.d.VehicleNo, what: x.d.DocType + (x.d.DocNo ? ' · ' + x.d.DocNo : ''), exp: x.d.ExpiryDate }))
      .concat(licenceAlerts().map(x => ({ n: x.n, who: x.d.DriverName, what: 'Driving licence' + (x.d.LicenceNo ? ' · ' + x.d.LicenceNo : ''), exp: x.d.LicenceExpiry }))).sort((a, b) => a.n - b.n);
    const alerts = '<div class="card card-pad"><h3 class="sec-title">' + icon('bell') + 'Expiry alerts<small>Expired, within ' + ad.orange + ' days, within ' + ad.yellow + ' days</small></h3>' +
      (al.length ? '<div class="table-wrap"><table class="grid"><thead><tr><th>Vehicle / driver</th><th>Document</th><th>Expiry</th></tr></thead><tbody>' +
        al.slice(0, 12).map(x => '<tr><td><strong>' + esc(x.who) + '</strong></td><td>' + esc(x.what) + '</td><td>' + expiryPill(x.exp) + '</td></tr>').join('') +
        '</tbody></table></div>' + (al.length > 12 ? '<p class="muted" style="margin:10px 0 0">+ ' + (al.length - 12) + ' more.</p>' : '')
        : '<div class="empty" style="padding:24px">' + icon('check') + '<p>No vehicle document or driver licence expires in the next ' + ad.yellow + ' days.</p></div>') +
      '<p style="margin:10px 0 0"><a class="link" href="#/alerts">See all documents and licences</a></p></div>';
    let setup = '';
    if (isAdmin()) {
      const steps = [
        ['Copy masters from the old app', active('Vehicles').length > 0 && active('Drivers').length > 0, 'Upload Data > "Copy from the old AppSheet app"', '#/upload'],
        ['Check vehicle types and capacities', veh.length > 0 && veh.every(v => v.VehicleType !== 'Bus' || v.SeatingCapacity), 'Seating capacity for buses, loading capacity for goods vehicles', '#/m/Vehicles'],
        ['Driver mobile numbers and licences', active('Drivers').length > 0 && active('Drivers').every(x => x.Mobile && x.LicenceExpiry), 'Needed for alerts', '#/m/Drivers'],
        ['Fuel bunks and price list', active('Bunks').length > 0 && (d.FuelRates || []).length > 0, 'Your 2 to 3 bunks, then their rates in Fuel > Price list', active('Bunks').length ? '#/fuel/rates' : '#/m/Bunks'],
        ['OT slabs', active('OTSlabs').length > 0, 'Km and time slabs with amounts', '#/m/OTSlabs'],
        ['User logins', isSuper() ? (d.Users || []).filter(x => x.Active !== 'No').length > 1 : true, 'Create users and give each their entry screens', isSuper() ? '#/m/Users' : '#/home'],
      ];
      setup = '<div class="card card-pad"><h3 class="sec-title">Setup checklist<small>' + steps.filter(s => s[1]).length + ' of ' + steps.length + ' done</small></h3><div class="steps">' + steps.map(s =>
        '<a class="step' + (s[1] ? ' done' : '') + '" href="' + s[3] + '"><span class="step-dot">' + icon(s[1] ? 'check' : 'chevronRight') + '</span><div><strong>' + esc(s[0]) + '</strong><small>' + esc(s[2]) + '</small></div></a>').join('') + '</div></div>';
    }
    const road = '<div class="card card-pad"><h3 class="sec-title">Build plan<small>Phase by phase</small></h3><ol class="roadmap">' +
      ['Phase 1 (done): login and roles, masters, Excel upload, copy masters from AppSheet', 'Phase 2 (done): Trips, missed km, running km + old trip sheet', 'Phase 3 (done): Fuel with KMPL, Maintenance + old bills', '<strong>Phase 4 (now): Daily check (cleaning, uniform, alcohol), halt allowance, documents and alerts</strong>', 'Phase 5: Tyres and batteries, per-vehicle asset view', 'Phase 6: Driver OT, salary upload, FASTag, accidents, discipline', 'Phase 7: Reports, cost per km, scorecard, downloads, email alerts']
        .map(t => '<li>' + t + '</li>').join('') + '</ol></div>';
    const can = sc => isAdmin() || u.Screens.includes(sc);
    const heroBtns = (can('Trips') ? '<a class="btn btn-primary" href="#/trips">' + icon('route') + 'New trip</a>' : '') + (can('Fuel') ? '<a class="btn" href="#/fuel">' + icon('fuel') + 'Fuel entry</a>' : '') +
      (can('Bus Cleaning') || can('Alcohol Check') ? '<a class="btn" href="#/checks">' + icon('sparkle') + 'Daily check</a>' : '') + (can('Maintenance') ? '<a class="btn" href="#/maintenance">' + icon('wrench') + 'Maintenance bill</a>' : '') + (isAdmin() ? '<a class="btn" href="#/upload">' + icon('upload') + 'Upload data</a>' : '');
    const mine = role() === 'User' ? (u.Screens.length ? u.Screens.map(s => '<span class="chip">' + esc(s) + '</span>').join('') : '<span class="chip">No entry screens given yet - ask your Super Admin</span>') : '';
    $('#content').innerHTML =
      '<div class="card hero"><div><h2>' + greet + ', ' + esc((u.FullName || u.Username).split(' ')[0]) + '</h2><p>' +
      (role() === 'User' ? 'Your entry screens:' : 'Vehicle-wise and driver-wise cost and performance for the Otto transport team.') + '</p>' + (mine ? '<div class="chips" style="margin-top:10px">' + mine + '</div>' : '') + '</div>' +
      (heroBtns ? '<div class="hero-actions">' + heroBtns + '</div>' : '') + '</div>' +
      (tiles ? '<div class="tiles">' + tiles + '</div>' : '') +
      '<div class="grid-2">' + (canView() ? alerts : road) + (setup || (canView() ? road : '')) + '</div>' + (setup ? '<div style="margin-top:20px">' + road + '</div>' : '');
  }

  function renderSoon(k) {
    const s = SOON[k]; setTitle(s.label, s.phase);
    $('#content').innerHTML = '<div class="card empty" style="padding:64px 24px"><div class="tile-ico" style="margin:0 auto 14px;width:56px;height:56px">' + icon(s.icon) + '</div><h2 style="margin:0 0 8px;color:var(--ink)">' + esc(s.label) + '</h2><p style="max-width:540px;margin:0 auto 10px;line-height:1.6">' + esc(s.text) + '</p><p><span class="pill warn">Coming in ' + esc(s.phase) + '</span></p></div>';
  }

  // ------------------------------------------------------------ list page
  function renderList(tab) {
    const def = S.schema[tab];
    setTitle(def.title, def.group === 'Admin' ? 'Settings and Users' : 'Masters');
    const st = S.lists[tab] = S.lists[tab] || { q: '', status: 'Active', f: '', page: 1 };
    const hasActive = def.cols.some(c => c.k === 'Active');
    const fcol = def.filter && def.cols.find(c => c.k === def.filter);
    $('#content').innerHTML = '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="search input-icon">' + icon('search') + '<input id="q" placeholder="Search ' + esc(def.title.toLowerCase()) + '" value="' + esc(st.q) + '"></div>' +
      (fcol ? '<select id="fCol" title="' + esc(fcol.label) + '"><option value="">All ' + esc(fcol.label.toLowerCase()) + 's</option>' + fcol.options.map(o => '<option' + (st.f === o ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>' : '') +
      (hasActive ? '<select id="fStatus" title="Status">' + ['All', 'Active', 'Inactive'].map(o => '<option' + (st.status === o ? ' selected' : '') + '>' + o + '</option>').join('') + '</select>' : '') +
      '<span class="grow"></span>' +
      (isSuper() && !def.keyed ? '<button class="btn" id="xlBtn" title="Download this list as Excel">' + icon('download') + 'Excel</button>' : '') +
      (canEdit(tab) && def.key && tab !== 'Users' ? '<a class="btn" href="#/upload/' + tab + '">' + icon('upload') + 'Upload</a>' : '') +
      (canEdit(tab) && !def.keyed ? '<button class="btn btn-primary" id="addBtn">' + icon('plus') + 'Add ' + esc(singular(tab)) + '</button>' : '') +
      '</div><div id="listBody"></div></div>';
    const q = $('#q');
    q.addEventListener('input', () => { st.q = q.value; st.page = 1; drawRows(tab); });
    if (hasActive) $('#fStatus').addEventListener('change', e => { st.status = e.target.value; st.page = 1; drawRows(tab); });
    if (fcol) $('#fCol').addEventListener('change', e => { st.f = e.target.value; st.page = 1; drawRows(tab); });
    if ($('#addBtn')) $('#addBtn').addEventListener('click', () => openEditor(tab, null));
    if ($('#xlBtn')) $('#xlBtn').addEventListener('click', () => downloadList(tab));
    drawRows(tab);
  }
  const SINGULAR = { Vehicles: 'vehicle', Drivers: 'driver', Vendors: 'vendor', Bunks: 'bunk', Products: 'product', OTSlabs: 'OT slab', Users: 'user' };
  const singular = t => SINGULAR[t] || t.toLowerCase();
  const colOf = (def, k) => def.cols.find(c => c.k === k) || { k: k, t: 'text', label: k === 'LastLoginAt' ? 'Last login' : k };

  function filtered(tab) {
    const def = S.schema[tab], st = S.lists[tab];
    const show = def.keyed ? ['Key', 'Value', 'Note'] : def.show;
    let rows = (S.data[tab] || []).slice();
    if (st.status === 'Active') rows = rows.filter(r => r.Active !== 'No');
    if (st.status === 'Inactive') rows = rows.filter(r => r.Active === 'No');
    if (st.f && def.filter) rows = rows.filter(r => r[def.filter] === st.f);
    if (st.q.trim()) {
      const words = st.q.toLowerCase().split(/\s+/).filter(Boolean);
      rows = rows.filter(r => { const hay = def.cols.map(c => r[c.k]).join(' ').toLowerCase(); return words.every(w => hay.includes(w)); });
    }
    if (def.key) rows.sort((a, b) => String(a[def.key]).localeCompare(String(b[def.key]), 'en', { numeric: true }));
    return { rows, show };
  }
  function drawRows(tab) {
    const def = S.schema[tab], st = S.lists[tab];
    const idk = (def.cols.find(c => c.t === 'id') || {}).k;
    const { rows, show } = filtered(tab);
    const per = 10, pages = Math.max(1, Math.ceil(rows.length / per));
    st.page = Math.min(st.page, pages);
    const pageRows = rows.slice((st.page - 1) * per, st.page * per);
    const head = show.map(k => { const c = colOf(def, k); return '<th class="' + (c.t === 'num' || c.t === 'int' ? 'num' : '') + '">' + esc((c.label || k).replace(/ \(.*\)$/, '')) + '</th>'; }).join('');
    const body = pageRows.map(r => '<tr class="click" data-id="' + esc(def.keyed ? r.Key : r[idk]) + '">' + show.map((k, i) => cell(def, colOf(def, k), r[k], r, tab, i)).join('') + '</tr>').join('');
    const total = (S.data[tab] || []).length;
    $('#listBody').innerHTML = rows.length
      ? '<div class="table-wrap"><table class="grid cards"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>' + pager(st.page, pages, rows.length, total)
      : '<div class="empty">' + icon(total ? 'search' : 'database') + '<p>' + (total ? 'Nothing matches your search or filters.' : 'No ' + esc(def.title.toLowerCase()) + ' yet.' + (canEdit(tab) && def.key ? ' Add them one by one or use Upload.' : '')) + '</p></div>';
    labelCells($('#listBody'));
    $('#listBody').querySelectorAll('tbody tr').forEach(tr => tr.addEventListener('click', e => {
      if (e.target.closest('[data-tog]')) return;
      const row = (S.data[tab] || []).find(r => (def.keyed ? r.Key : r[idk]) === tr.dataset.id);
      if (row) openEditor(tab, row);
    }));
    $('#listBody').querySelectorAll('[data-tog] input').forEach(cb => cb.addEventListener('change', () => toggleActive(tab, cb.closest('tr').dataset.id, cb)));
    $('#listBody').querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => { st.page = Number(b.dataset.page); drawRows(tab); }));
  }
  function cell(def, c, v, r, tab, i) {
    if (i === 0 && (c.t === 'text' || def.keyed)) return '<td class="key-cell">' + esc(v) + '</td>';
    if (c.t === 'bool') {
      const on = v !== 'No';
      // Admins (Super Admin for Users) switch a row Active / Inactive right from the list. Nobody can switch off their own login.
      if (canEdit(tab) && !(tab === 'Users' && r.UserID === S.user.UserID))
        return '<td><label class="switch row-switch" data-tog title="' + (on ? 'Click to make inactive' : 'Click to make active') + '"><input type="checkbox"' + (on ? ' checked' : '') + '><i></i><b>' + (on ? 'Active' : 'Inactive') + '</b></label></td>';
      return '<td><span class="pill ' + (on ? 'good">Active' : 'muted">Inactive') + '</span></td>';
    }
    if (c.k === 'LicenceExpiry') return '<td>' + expiryPill(v) + '</td>';
    if (c.t === 'date') return '<td>' + esc(fmtDate(v) || '-') + '</td>';
    if (c.t === 'multi') return '<td>' + (splitList(v).length ? '<div class="chips">' + splitList(v).slice(0, 3).map(x => '<span class="chip">' + esc(x) + '</span>').join('') + (splitList(v).length > 3 ? '<span class="chip">+' + (splitList(v).length - 3) + '</span>' : '') + '</div>' : '<span class="muted">' + (c.k === 'Screens' && r.Role !== 'User' ? 'All (by role)' : '-') + '</span>') + '</td>';
    if (c.t === 'num' || c.t === 'int') return '<td class="num">' + esc(v === '' ? '-' : fmtNum(v)) + '</td>';
    if (c.k === 'Role') return '<td><span class="pill ' + (v === 'Super Admin' ? 'ink' : v === 'Admin' ? 'warn' : v === 'Manager' ? 'good' : 'muted') + '">' + esc(v) + '</span></td>';
    if (c.k === 'VehicleType') return '<td><span class="chip">' + esc(v) + '</span></td>';
    if (tab === 'Settings' && c.k === 'Note') return '<td class="muted" style="max-width:420px">' + esc(v) + '</td>';
    if (tab === 'Settings' && c.k === 'Value') return '<td><strong>' + esc(v) + '</strong></td>';
    return '<td>' + esc(v === '' ? '-' : v) + '</td>';
  }
  // Row slider: saves the same row with only Active changed (same checks as the editor).
  async function toggleActive(tab, id, cb) {
    const def = S.schema[tab], idk = (def.cols.find(c => c.t === 'id') || {}).k;
    const row = (S.data[tab] || []).find(r => r[idk] === id);
    const sw = cb.closest('.row-switch'), lab = sw.querySelector('b');
    if (!row) return;
    const want = cb.checked ? 'Yes' : 'No';
    lab.textContent = want === 'Yes' ? 'Active' : 'Inactive';
    sw.classList.add('busy');
    try {
      const payload = {};
      def.cols.forEach(c => { if (!['audit', 'hidden'].includes(c.t)) payload[c.k] = row[c.k] === undefined ? '' : row[c.k]; });
      payload.Active = want;
      const r = await api('/api/save', { tab, row: payload });
      S.data[tab] = r.rows;
      const name = row[def.key] || row.SlabName || id;
      const st = S.lists[tab];
      toast(name + ' is now ' + (want === 'Yes' ? 'active' : 'inactive') + (st && st.status !== 'All' ? '. It moved to the "' + (want === 'Yes' ? 'Active' : 'Inactive') + '" filter.' : '.'));
      drawRows(tab);
    } catch (e) {
      cb.checked = want !== 'Yes'; lab.textContent = want !== 'Yes' ? 'Active' : 'Inactive';
      sw.classList.remove('busy');
      toast(e.message, true);
    }
  }
  function pager(page, pages, count, total) {
    const nums = [];
    for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '...') nums.push('...');
    return '<div class="pager"><span class="info">Page ' + page + ' of ' + pages + ' · ' + count + ' record' + (count === 1 ? '' : 's') + (count !== total ? ' (of ' + total + ')' : '') + '</span>' +
      '<button data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + ' title="Previous">' + icon('chevronLeft') + '</button>' +
      nums.map(n => n === '...' ? '<span class="gap">...</span>' : '<button data-page="' + n + '" class="' + (n === page ? 'on' : '') + '">' + n + '</button>').join('') +
      '<button data-page="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + ' title="Next">' + icon('chevronRight') + '</button></div>';
  }
  // Phones show list tables as cards: each cell gets its column name as a label (used by the CSS).
  function labelCells(root) {
    root.querySelectorAll('table.grid.cards').forEach(t => {
      const heads = Array.from(t.querySelectorAll('thead th')).map(th => th.textContent.trim());
      t.querySelectorAll('tbody tr').forEach(tr => Array.from(tr.children).forEach((td, i) => td.setAttribute('data-label', heads[i] || '')));
    });
  }

  // Super Admin: the filtered list as an Excel file (orange header row, like the report format).
  async function downloadList(tab) {
    try {
      const X = await loadXlsx(), def = S.schema[tab];
      const cols = def.cols.filter(c => !['hidden'].includes(c.t));
      const { rows } = filtered(tab);
      const head = cols.map(c => c.t === 'id' ? 'ID' : c.t === 'audit' ? c.k.replace(/([a-z])([A-Z])/, '$1 $2') : (c.label || c.k));
      const body = rows.map(r => cols.map(c => c.t === 'int' || c.t === 'num' ? (r[c.k] === '' ? '' : Number(r[c.k])) : c.t === 'bool' ? (r[c.k] === 'No' ? 'Inactive' : 'Active') : c.t === 'date' ? fmtDate(r[c.k]) : r[c.k]));
      const ws = X.utils.aoa_to_sheet([head].concat(body));
      ws['!cols'] = head.map((h, i) => ({ wch: Math.min(40, Math.max(10, h.length + 2, ...body.slice(0, 200).map(r => String(r[i] === undefined ? '' : r[i]).length + 1))) }));
      head.forEach((h, i) => { const a = X.utils.encode_cell({ r: 0, c: i }); ws[a].s = { font: { bold: true, color: { rgb: '0B2014' } }, fill: { fgColor: { rgb: 'F8A51A' } } }; });
      const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, def.title.slice(0, 30));
      X.writeFile(wb, def.title + ' ' + todayIso() + '.xlsx');
    } catch (e) { toast(e.message, true); }
  }

  // ------------------------------------------------------------ editor drawer
  let closeDrawer = () => {};
  function openEditor(tab, row) {
    const def = S.schema[tab], isNew = !row, edit = canEdit(tab);
    const idc = def.cols.find(c => c.t === 'id');
    const val = {};
    def.cols.forEach(c => { if (c.t !== 'audit') val[c.k] = row ? row[c.k] : (c.def !== undefined ? c.def : ''); });
    if (isNew && def.filter && S.lists[tab] && S.lists[tab].f) val[def.filter] = S.lists[tab].f;
    $('#drawerKicker').textContent = def.title + (row && idc ? ' · ' + row[idc.k] : '');
    $('#drawerTitle').textContent = isNew ? 'Add ' + singular(tab) : (def.keyed ? row.Key : (row[def.key] || (edit ? 'Edit ' : 'View ') + singular(tab)));
    const form = $('#drawerForm'); form.innerHTML = '';
    if (!edit) form.insertAdjacentHTML('beforeend', '<div class="readonly-note">' + icon('lock') + 'View only. Admins can change masters.</div>');
    const fields = def.keyed ? [{ k: 'Value', t: 'text', label: 'Value', hint: row.Note }] : def.cols.filter(c => !['id', 'audit', 'hidden'].includes(c.t));
    const els = fields.map(c => { const el = fieldEl(c, val, edit, refreshShow); el.dataset.k = c.k; form.appendChild(el); return { c, el }; });
    function refreshShow() { els.forEach(({ c, el }) => { el.hidden = !!c.showIf && !Object.entries(c.showIf).every(([k, list]) => list.includes(val[k])); }); }
    refreshShow();
    if (row && !def.keyed) {
      const a = document.createElement('div'); a.className = 'audit';
      a.innerHTML = (row.CreatedAt ? '<span>Created by ' + esc(row.CreatedBy) + ' on ' + esc(row.CreatedAt) + '</span>' : '') + (row.UpdatedAt ? '<span>Last changed by ' + esc(row.UpdatedBy) + ' on ' + esc(row.UpdatedAt) + '</span>' : '') + (row.LastLoginAt ? '<span>Last login ' + esc(row.LastLoginAt) + '</span>' : '');
      form.appendChild(a);
    }
    const err = document.createElement('div'); err.className = 'form-error'; err.hidden = true; form.appendChild(err);
    const foot = $('#drawerFoot');
    foot.innerHTML = (tab === 'Users' && row && row.UserID !== S.user.UserID && isSuper() ? '<button class="btn btn-ghost" type="button" id="resetPw">' + icon('key') + 'Reset password</button>' : '') +
      '<span class="grow"></span><button class="btn" type="button" data-close>' + (edit ? 'Cancel' : 'Close') + '</button>' + (edit ? '<button class="btn btn-primary" type="button" id="saveBtn">' + icon('check') + (isNew ? 'Add' : 'Save') + '</button>' : '');
    const wrap = $('#drawerWrap'); wrap.hidden = false; hydrate(wrap);
    closeDrawer = () => { wrap.hidden = true; form.innerHTML = ''; };
    wrap.querySelectorAll('[data-close]').forEach(b => b.onclick = closeDrawer);
    form.onsubmit = e => { e.preventDefault(); if (edit) save(); };
    if (edit) $('#saveBtn').onclick = save;
    const rp = $('#resetPw'); if (rp) rp.onclick = () => resetPassword(row);
    const first = form.querySelector('input:not([type=checkbox]):not([disabled])'); if (first && edit) setTimeout(() => first.focus(), 60);

    async function save() {
      err.hidden = true;
      const shown = els.filter(x => !x.el.hidden).map(x => x.c);
      const missing = shown.filter(c => c.req && (c.t === 'multi' ? !splitList(val[c.k]).length : String(val[c.k] === undefined ? '' : val[c.k]).trim() === '')).map(c => c.label || c.k);
      if (missing.length) { err.textContent = 'Please fill in: ' + missing.join(', ') + '.'; err.hidden = false; return; }
      const b = $('#saveBtn'); b.disabled = true; b.innerHTML = icon('loader', 'spin-i') + 'Saving...';
      try {
        const payload = Object.assign({}, val);
        if (def.keyed) payload.Key = row.Key; else if (row && idc) payload[idc.k] = row[idc.k];
        const r = await api('/api/save', { tab, row: payload });
        S.data[tab] = r.rows;
        closeDrawer(); drawRows(tab);
        toast((isNew ? 'Added ' : 'Saved ') + (r.id || ''));
        if (r.tempPassword) showTempPassword(String(payload.Username).trim().toLowerCase(), r.tempPassword, true);
      } catch (e) { err.textContent = e.message; err.hidden = false; b.disabled = false; b.innerHTML = icon('check') + (isNew ? 'Add' : 'Save'); }
    }
  }

  function fieldEl(c, val, edit, onChange) {
    const w = document.createElement('div'); w.className = 'field';
    const lab = '<span>' + esc(c.label || c.k) + (c.req && edit ? '<i class="req">*</i>' : '') + '</span>';
    const hint = c.hint && edit ? '<small>' + esc(c.hint) + '</small>' : '';
    const v = val[c.k] === undefined || val[c.k] === null ? '' : val[c.k];
    const dis = edit ? '' : ' disabled';
    if (c.t === 'bool') {
      w.innerHTML = lab + '<label class="switch"><input type="checkbox"' + (v !== 'No' ? ' checked' : '') + dis + '><i></i><b>' + (v !== 'No' ? 'Active' : 'Inactive') + '</b></label>' + (edit ? '<small>Inactive entries stay in the sheet with their history but drop out of the entry dropdowns.</small>' : '');
      const cb = w.querySelector('input'); cb.onchange = () => { val[c.k] = cb.checked ? 'Yes' : 'No'; w.querySelector('b').textContent = cb.checked ? 'Active' : 'Inactive'; };
    } else if (c.t === 'select' && c.options.length <= 4) {
      w.innerHTML = lab + '<div class="seg">' + c.options.map(o => '<button type="button" class="' + (o === v ? 'on' : '') + '"' + dis + '>' + esc(o) + '</button>').join('') + '</div>' + hint;
      w.querySelectorAll('.seg button').forEach(b => b.onclick = () => { val[c.k] = b.textContent; w.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b)); onChange(); });
    } else if (c.t === 'select') {
      w.innerHTML = lab + '<select class="input"' + dis + '>' + c.options.map(o => '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>' + hint;
      const sel = w.querySelector('select'); sel.onchange = () => { val[c.k] = sel.value; onChange(); };
    } else if (c.t === 'multi') {
      w.innerHTML = lab + '<div class="checks"></div>' + hint;
      const box = w.querySelector('.checks');
      const draw = () => {
        const cur = splitList(val[c.k]);
        box.innerHTML = c.options.map(o => '<button type="button" class="opt' + (cur.includes(o) ? ' on' : '') + '" data-o="' + esc(o) + '"' + dis + '>' + (cur.includes(o) ? icon('check') : '') + esc(o) + '</button>').join('');
        box.querySelectorAll('.opt').forEach(b => b.onclick = () => { const l = splitList(val[c.k]), o = b.dataset.o; val[c.k] = (l.includes(o) ? l.filter(x => x !== o) : c.options.filter(x => l.includes(x) || x === o)).join(', '); draw(); });
      };
      draw();
    } else if (c.t === 'date' || c.t === 'time') {
      w.innerHTML = lab + '<input class="input" type="' + c.t + '" value="' + esc(v) + '"' + dis + '>' + hint;
      const inp = w.querySelector('input'); inp.oninput = () => { val[c.k] = inp.value; };
    } else {
      const type = (c.t === 'int' || c.t === 'num') ? 'number' : c.phone ? 'tel' : 'text';
      w.innerHTML = lab + '<input class="input" type="' + type + '"' + (type === 'number' ? ' step="any" inputmode="decimal"' : '') + ' value="' + esc(v) + '"' + (c.lower || c.nospace ? ' autocapitalize="off" autocomplete="off"' : '') + dis + '>' + hint;
      const inp = w.querySelector('input');
      if (c.upper) inp.style.textTransform = 'uppercase';
      inp.oninput = () => { val[c.k] = c.upper ? inp.value.toUpperCase() : inp.value; };
    }
    return w;
  }

  function showTempPassword(username, pw, isNew) {
    dialog('<h3>' + icon('key') + (isNew ? 'User created' : 'Password reset') + '</h3><p>Give these details to <strong>' + esc(username) + '</strong>. They will be asked to choose their own password at first login. This password is shown only once.</p>' +
      '<div class="secret">' + esc(pw) + '</div><div class="actions"><button class="btn" id="copyPw">' + icon('copy') + 'Copy</button><button class="btn btn-primary" data-dclose>Done</button></div>', d => {
      d.querySelector('#copyPw').onclick = () => { try { navigator.clipboard.writeText('Transport Management login\nUsername: ' + username + '\nTemporary password: ' + pw + '\n' + location.href.split('#')[0]); toast('Copied.'); } catch (e) { toast('Copy did not work. Please note it down.', true); } };
    });
  }
  function resetPassword(row) {
    dialog('<h3>' + icon('key') + 'Reset password?</h3><p>' + esc(row.FullName) + ' (' + esc(row.Username) + ') will get a new temporary password and will be logged out everywhere.</p><div class="actions"><button class="btn" data-dclose>Cancel</button><button class="btn btn-primary" id="doReset">Reset password</button></div>', (d, close) => {
      d.querySelector('#doReset').onclick = async () => {
        try { const r = await api('/api/reset-password', { UserID: row.UserID }); close(); closeDrawer(); showTempPassword(row.Username, r.tempPassword, false); }
        catch (e) { close(); toast(e.message, true); }
      };
    });
  }
  function changePwDialog() {
    dialog('<h3>' + icon('key') + 'Change password</h3><form id="cpw" class="steps" style="gap:12px" novalidate>' +
      '<label class="field"><span>Current password</span><input class="input" type="password" name="o" autocomplete="current-password"></label>' +
      '<label class="field"><span>New password (at least 8 characters)</span><input class="input" type="password" name="n" autocomplete="new-password"></label>' +
      '<label class="field"><span>Type the new password again</span><input class="input" type="password" name="c" autocomplete="new-password"></label>' +
      '<div class="form-error" hidden></div><div class="actions"><button type="button" class="btn" data-dclose>Cancel</button><button class="btn btn-primary" type="submit">Save password</button></div></form>', (d, close) => {
      const f = d.querySelector('#cpw'), e = f.querySelector('.form-error');
      f.onsubmit = async ev => {
        ev.preventDefault(); e.hidden = true;
        const m = pwCheck(f.o.value, f.n.value, f.c.value); if (m) { e.textContent = m; e.hidden = false; return; }
        try { const r = await api('/api/password', { oldPassword: f.o.value, newPassword: f.n.value }); S.token = r.token; store.set('tm_token', r.token); close(); toast('Password changed.'); }
        catch (x) { e.textContent = x.message; e.hidden = false; }
      };
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!$('#dialogWrap').hidden) { $('#dialogWrap').hidden = true; return; }
    if (!$('#drawerWrap').hidden) closeDrawer();
  });

  // Searchable dropdown: turns a normal <select> into a button + search box + list. The <select> stays (hidden) and keeps
  // the value, so code that reads sel.value or listens to "change" works unchanged. After setting sel.value in code,
  // call sel._ss.sync() to update the button text.
  let openSS = null;   // close() of the searchable dropdown that is open
  function searchSelect(sel, placeholder) {
    if (!sel || sel._ss) return sel && sel._ss;
    const wrap = document.createElement('div'); wrap.className = 'ss';
    sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(sel); sel.hidden = true;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'input ss-btn'; btn.setAttribute('aria-haspopup', 'listbox');
    const panel = document.createElement('div'); panel.className = 'ss-panel'; panel.hidden = true;
    panel.innerHTML = '<div class="ss-search">' + icon('search') + '<input class="ss-q" type="search" placeholder="' + esc(placeholder || 'Type to search...') + '" autocomplete="off" autocapitalize="off" spellcheck="false"></div><div class="ss-list" role="listbox"></div>';
    wrap.appendChild(btn); wrap.appendChild(panel);
    const q = panel.querySelector('.ss-q'), list = panel.querySelector('.ss-list');
    let items = [], act = -1;
    const flat = t => t.toLowerCase().replace(/[\s.\-()]/g, '');
    const label = () => {
      const o = sel.options[sel.selectedIndex];
      btn.innerHTML = '<span class="' + (o && o.value ? '' : 'ph') + '">' + esc(o ? o.text : '') + '</span>' + icon('chevronDown');
      btn.disabled = sel.disabled;
    };
    const mark = scroll => list.querySelectorAll('.ss-opt').forEach((d, i) => { d.classList.toggle('act', i === act); if (scroll && i === act) d.scrollIntoView({ block: 'nearest' }); });
    const draw = () => {
      const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      const hit = o => o.value !== '' || (!words.length && !/^choose /i.test(o.text));
      const match = (o, g) => { const t = o.text + (g ? ' ' + g : ''); return words.every(w => t.toLowerCase().includes(w) || flat(t).includes(flat(w))); };
      items = []; let html = '';
      for (const node of sel.children) {
        const g = node.tagName === 'OPTGROUP' ? node.label : '';
        const opts = (g ? [...node.children] : [node]).filter(o => hit(o) && match(o, g));
        if (!opts.length) continue;
        if (node.tagName === 'OPTGROUP') html += '<div class="ss-group">' + esc(node.label) + '</div>';
        opts.forEach(o => { items.push(o); html += '<div class="ss-opt' + (o.value === sel.value ? ' on' : '') + (o.value === '' ? ' none' : '') + '" role="option" data-i="' + (items.length - 1) + '">' + esc(o.text) + '</div>'; });
      }
      list.innerHTML = html || '<div class="ss-empty">No match for "' + esc(q.value) + '"</div>';
      act = Math.max(0, items.findIndex(o => o.value === sel.value && o.value !== ''));
      if (words.length) act = items.findIndex(o => o.value !== '');
      mark(true);
    };
    const outside = e => { if (!wrap.contains(e.target)) close(); };
    const open = () => { if (sel.disabled) return; if (openSS && openSS !== close) openSS(); openSS = close; panel.hidden = false; wrap.classList.add('open'); q.value = ''; draw(); q.focus(); document.addEventListener('mousedown', outside, true); document.addEventListener('touchstart', outside, true); };
    const close = () => { if (openSS === close) openSS = null; panel.hidden = true; wrap.classList.remove('open'); document.removeEventListener('mousedown', outside, true); document.removeEventListener('touchstart', outside, true); };
    const pick = o => { const changed = sel.value !== o.value; sel.value = o.value; label(); close(); btn.focus(); if (changed) sel.dispatchEvent(new Event('change', { bubbles: true })); };
    btn.onclick = () => (panel.hidden ? open() : close());
    btn.onkeydown = e => {
      if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); open(); q.value = e.key; draw(); }
      else if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    };
    q.oninput = draw;
    q.onkeydown = e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); act = Math.min(items.length - 1, act + 1); mark(true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(0, act - 1); mark(true); }
      else if (e.key === 'Enter') { e.preventDefault(); if (items[act]) pick(items[act]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); btn.focus(); }
      else if (e.key === 'Tab') close();
    };
    list.addEventListener('mousedown', e => e.preventDefault());
    list.addEventListener('click', e => { const d = e.target.closest('.ss-opt'); if (d) pick(items[Number(d.dataset.i)]); });
    sel.addEventListener('change', label);
    // Clicking the field's label opens the list (the real <select> is hidden).
    const lab = wrap.closest('label'); if (lab) lab.addEventListener('click', e => { if (!wrap.contains(e.target)) { e.preventDefault(); open(); } });
    label();
    return (sel._ss = { sync: label, open, close });
  }

  // ------------------------------------------------------------ file copies (Cloudflare R2)
  // Opens a stored copy in a new tab. The tab is opened at once (pop-up blockers allow that) and filled when the file arrives.
  async function openFile(key) {
    const w = window.open('', '_blank');
    try {
      const r = await fetch(API + '/api/files/get?key=' + encodeURIComponent(key), { headers: { Authorization: 'Bearer ' + S.token } });
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'The file could not be opened.'); }
      const url = URL.createObjectURL(await r.blob());
      if (w) w.location = url; else location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { if (w) w.close(); toast(e.message, true); }
  }
  // A "file copy" field: choose a photo or PDF, it is uploaded at once and the field keeps its key.
  // cur = { key, name } of the saved copy (key may be an old AppSheet file name, shown but not openable).
  function fileField(kind, cur, label) {
    const w = document.createElement('div'); w.className = 'field file-field';
    const st = { key: cur && cur.key ? cur.key : '', name: cur && cur.name ? cur.name : '', changed: false };
    const draw = () => {
      const stored = /^(doc|bill)\//.test(st.key);
      w.innerHTML = '<span>' + esc(label || 'File copy') + '</span>' + (!S.filesOn ? '<small class="muted">File upload is not switched on yet (Cloudflare R2 storage).</small>' :
        '<div class="file-row">' + (st.key ? (stored ? '<button type="button" class="btn btn-sm" data-open>' + icon('file') + esc(st.name || 'Open copy') + '</button>' : '<span class="muted" title="Old app file, stays in AppSheet">' + esc(st.key.split('/').pop()) + '</span>') +
          '<button type="button" class="btn btn-ghost btn-sm" data-rm title="Remove the copy">' + icon('x') + '</button>' : '') +
        '<label class="btn btn-sm">' + icon('upload') + (st.key ? 'Replace' : 'Add photo or PDF') + '<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" hidden></label></div><small class="muted">Photo or PDF, up to 5 MB.</small>');
      hydrate(w);
      const o = w.querySelector('[data-open]'); if (o) o.onclick = () => openFile(st.key);
      const rm = w.querySelector('[data-rm]'); if (rm) rm.onclick = () => { st.key = ''; st.name = ''; st.changed = true; draw(); };
      const inp = w.querySelector('input[type=file]'); if (inp) inp.onchange = () => { if (inp.files[0]) send(inp.files[0]); };
    };
    async function send(file) {
      const row = w.querySelector('.file-row');
      if (file.size > 5 * 1024 * 1024) return toast('The file is larger than 5 MB. Please choose a smaller photo or PDF.', true);
      row.innerHTML = '<span class="muted" style="display:flex;gap:6px;align-items:center">' + icon('loader', 'spin-i') + 'Uploading ' + esc(file.name) + '...</span>';
      try {
        const data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = () => rej(new Error('The file could not be read.')); fr.readAsDataURL(file); });
        const r = await api('/api/files/upload', { kind, name: file.name, type: file.type, data });
        st.key = r.key; st.name = r.name; st.changed = true; toast('File uploaded. Save to keep it.');
      } catch (e) { toast(e.message, true); }
      draw();
    }
    draw();
    return { el: w, get: () => st };
  }

  // Side panel for the other screen files: returns the empty form and footer to fill.
  function drawer(kicker, title) {
    $('#drawerKicker').textContent = kicker; $('#drawerTitle').textContent = title;
    const form = $('#drawerForm'), foot = $('#drawerFoot'), wrap = $('#drawerWrap');
    form.innerHTML = ''; foot.innerHTML = ''; form.onsubmit = e => e.preventDefault();
    wrap.hidden = false;
    closeDrawer = () => { wrap.hidden = true; form.innerHTML = ''; foot.innerHTML = ''; };
    wrap.querySelectorAll('.drawer-head [data-close], .drawer-scrim').forEach(b => b.onclick = closeDrawer);
    return { form, foot, close: () => closeDrawer() };
  }

  // Shared helpers for the other screen files (upload.js and the later phases).
  const TM = window.TM = { pages: {}, api, S, $, esc, icon, hydrate, toast, dialog, setTitle, store, isAdmin, isSuper, canView, pager, labelCells, loadXlsx, fmtDate, fmtNum, todayIso, splitList, singular, buildNav, route, drawer, role, searchSelect,
    expiryPill, daysTo, alertDays, currentDocs, docAlerts, licenceAlerts, setting, fileField, openFile };

  // ------------------------------------------------------------ boot
  hydrate();
  (async function boot() {
    if (!S.token) return showLogin();
    try { await startApp(); }
    catch (e) { if (!S.user) showLogin(); }
  })();
})();
