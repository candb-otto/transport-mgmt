/* Daily Check (Phase 4): one row per driver per day - bus cleaned, uniform, alcohol test.
   Also the checks list and the monthly Cleaning & Alcohol report with the cleaning payment. */
(function () {
  'use strict';
  const TM = window.TM;
  const { api, S, $, esc, icon, toast, dialog, setTitle, fmtNum, fmtDate, todayIso, isAdmin, isSuper, canView, loadXlsx } = TM;

  const C = { meta: null, date: todayIso(), marks: {}, q: '', list: { month: todayIso().slice(0, 7), driver: '', show: '', q: '', page: 1 }, rMonth: todayIso().slice(0, 7) };
  const has = sc => isAdmin() || (S.user.Screens || []).includes(sc);
  const canClean = () => has('Bus Cleaning'), canAlc = () => has('Alcohol Check');
  const canAdd = () => canClean() || canAlc();
  const vehicles = () => (S.data.Vehicles || []);
  const vehOf = id => vehicles().find(v => v.VehicleID === id);
  const rs = v => (v === '' || v === null || v === undefined) ? '-' : '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });

  TM.pages.checks = function (view) {
    if (!canView() && !canAdd()) { location.hash = '#/home'; return; }
    if (view === 'report' && canView()) return renderReport();
    if (view === 'list' && canView()) return renderList();
    renderEntry();
  };
  function tabs(on) {
    if (!canView()) return '';
    return '<div class="seg page-tabs">' + [['', 'Daily check', 'sparkle'], ['list', 'Checks list', 'sheet'], ['report', 'Cleaning & Alcohol report', 'chart']]
      .map(t => '<button type="button" data-go="' + t[0] + '" class="' + (on === t[0] ? 'on' : '') + '">' + icon(t[2]) + esc(t[1]) + '</button>').join('') + '</div>';
  }
  function wireTabs() { document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { location.hash = '#/checks' + (b.dataset.go ? '/' + b.dataset.go : ''); }); }

  // ------------------------------------------------------------ entry
  function renderEntry() {
    setTitle('Daily Check', 'Daily Entries');
    $('#content').innerHTML = tabs('') + '<div class="card"><div class="toolbar">' +
      '<label class="field-inline"><span>Date</span><input class="input" type="date" id="cDate" value="' + esc(C.date) + '" max="' + todayIso() + '"></label>' +
      '<label class="search input-icon"><span data-icon="search"></span><input class="input" id="cQ" placeholder="Find driver or bus" value="' + esc(C.q) + '"></label>' +
      '<span class="grow"></span>' + (canAdd() ? '<button class="btn" id="cAll" title="For every driver not saved yet: uniform Yes' + (canAlc() ? ', alcohol Pass' : '') + '">' + icon('check') + 'Mark all OK</button>' : '') +
      '</div><div id="cBody"><div class="loading">' + icon('loader') + 'Loading drivers...</div></div></div>';
    TM.hydrate($('#content'));
    wireTabs();
    $('#cDate').onchange = e => { if (e.target.value) { C.date = e.target.value; load(); } };
    $('#cQ').oninput = e => { C.q = e.target.value; filterRows(); };
    if ($('#cAll')) $('#cAll').onclick = markAll;
    load();
  }
  async function load() {
    const box = $('#cBody');
    box.innerHTML = '<div class="loading">' + icon('loader') + 'Loading drivers...</div>';
    try {
      C.meta = await api('/api/checks/meta?date=' + C.date);
      C.marks = {};
      C.meta.drivers.forEach(d => {
        const s = C.meta.saved.find(x => x.DriverID === d.DriverID);
        C.marks[d.DriverID] = s ? { VehicleID: s.VehicleID, Route: s.Route, Cleaned: s.Cleaned, Uniform: s.Uniform, Alcohol: s.Alcohol, Remarks: s.Remarks, saved: s, dirty: false }
          : { VehicleID: d.VehicleID, Route: d.Route, Cleaned: '', Uniform: '', Alcohol: '', Remarks: '', saved: null, dirty: false };
      });
      draw();
    } catch (e) { box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
  function vehicleOptions(sel) {
    const vs = vehicles().filter(v => v.Active !== 'No' || v.VehicleID === sel);
    return '<option value="">No vehicle</option>' + ['Bus', 'Car', 'Goods Vehicle', 'Two Wheeler', 'Other'].map(g => ({ g, list: vs.filter(v => v.VehicleType === g).sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo)) })).filter(x => x.list.length)
      .map(x => '<optgroup label="' + esc(x.g) + '">' + x.list.map(v => '<option value="' + esc(v.VehicleID) + '"' + (sel === v.VehicleID ? ' selected' : '') + '>' + esc(v.VehicleNo) + '</option>').join('') + '</optgroup>').join('');
  }
  const locked = m => m.saved && !isAdmin();
  function toggles(id, k, opts, m, off) {
    if (off) return '<span class="muted">-</span>';
    return '<div class="seg tog" data-k="' + k + '">' + opts.map(o => '<button type="button" data-v="' + o + '" class="' + (m[k] === o ? 'on ' + (o === 'No' || o === 'Fail' ? 'neg' : 'pos') : '') + '"' + (locked(m) ? ' disabled' : '') + '>' + o + '</button>').join('') + '</div>';
  }
  function rowHtml(d) {
    const m = C.marks[d.DriverID], v = vehOf(m.VehicleID), bus = v && v.VehicleType === 'Bus';
    return '<tr data-d="' + esc(d.DriverID) + '" class="' + (m.saved ? 'saved' : '') + '">' +
      '<td class="key-cell">' + esc(d.DriverName) + '<br><small class="muted">' + esc(d.EmployeeID || '') + (m.saved ? ' · <span class="pill good">Saved</span>' : '') + '</small></td>' +
      '<td><select class="input sm" data-f="VehicleID"' + (locked(m) ? ' disabled' : '') + '>' + vehicleOptions(m.VehicleID) + '</select></td>' +
      '<td><input class="input sm" data-f="Route" value="' + esc(m.Route || '') + '" placeholder="Route"' + (locked(m) ? ' disabled' : '') + ' style="text-transform:uppercase"></td>' +
      '<td>' + toggles(d.DriverID, 'Cleaned', ['Yes', 'No'], m, !canClean() || !bus) + '</td>' +
      '<td>' + toggles(d.DriverID, 'Uniform', ['Yes', 'No'], m) + '</td>' +
      '<td>' + toggles(d.DriverID, 'Alcohol', ['Pass', 'Fail'], m, !canAlc()) + '</td>' +
      '<td><input class="input sm" data-f="Remarks" value="' + esc(m.Remarks || '') + '" placeholder="Optional"' + (locked(m) ? ' disabled' : '') + '></td></tr>';
  }
  function draw() {
    const box = $('#cBody'), ds = C.meta.drivers;
    if (!ds.length) { box.innerHTML = '<div class="empty">' + icon('idCard') + '<p>No active drivers. Add them in Masters > Drivers.</p></div>'; return; }
    box.innerHTML = '<div class="sum-bar" id="cSum"></div>' +
      '<div class="table-wrap"><table class="grid cards check-grid"><thead><tr><th>Driver</th><th>Vehicle</th><th>Route</th><th>Bus cleaned</th><th>Uniform</th><th>Alcohol test</th><th>Remarks</th></tr></thead><tbody>' +
      ds.map(rowHtml).join('') + '</tbody></table></div>' +
      (canAdd() ? '<div class="form-error" id="cErr" hidden style="margin:12px 16px 0"></div><div class="trip-actions" style="padding:14px 16px"><button class="btn btn-primary" id="cSave">' + icon('check') + 'Save checks</button>' +
        '<span class="muted" style="font-size:12.5px">Only drivers with something marked are saved. Leave a driver blank when not on duty.' + (isAdmin() ? '' : ' Saved rows cannot be changed; ask an Admin.') + '</span></div>' : '');
    TM.labelCells(box);
    box.querySelectorAll('tbody tr').forEach(tr => wireRow(tr));
    if ($('#cSave')) $('#cSave').onclick = save;
    filterRows(); summary();
  }
  function wireRow(tr) {
    const id = tr.dataset.d, m = C.marks[id];
    tr.querySelectorAll('.tog button').forEach(b => b.onclick = () => {
      const k = b.parentElement.dataset.k; m[k] = m[k] === b.dataset.v ? '' : b.dataset.v; m.dirty = true; redrawRow(id);
    });
    tr.querySelectorAll('[data-f]').forEach(inp => {
      const ev = inp.tagName === 'SELECT' ? 'change' : 'input';
      inp.addEventListener(ev, () => {
        m[inp.dataset.f] = inp.dataset.f === 'Route' ? inp.value.toUpperCase() : inp.value; m.dirty = true;
        if (inp.dataset.f === 'VehicleID') { const v = vehOf(inp.value); if (!v || v.VehicleType !== 'Bus') m.Cleaned = ''; redrawRow(id); }
        else summary();
      });
    });
  }
  function redrawRow(id) {
    const tr = $('#cBody tr[data-d="' + id + '"]'), d = C.meta.drivers.find(x => x.DriverID === id);
    const tmp = document.createElement('tbody'); tmp.innerHTML = rowHtml(d);
    const nr = tmp.firstElementChild; tr.replaceWith(nr); TM.labelCells($('#cBody')); wireRow(nr); summary(); filterRows();
  }
  function filterRows() {
    const words = C.q.toLowerCase().split(/\s+/).filter(Boolean);
    document.querySelectorAll('#cBody tbody tr').forEach(tr => {
      const d = C.meta.drivers.find(x => x.DriverID === tr.dataset.d), v = vehOf(C.marks[d.DriverID].VehicleID);
      const hay = (d.DriverName + ' ' + d.EmployeeID + ' ' + (v ? v.VehicleNo : '')).toLowerCase();
      tr.hidden = !words.every(w => hay.includes(w));
    });
  }
  function summary() {
    const ms = Object.values(C.marks), c = k => v => ms.filter(m => m[k] === v).length;
    const marked = ms.filter(m => m.Cleaned || m.Uniform || m.Alcohol).length;
    const el = $('#cSum'); if (!el) return;
    el.innerHTML = '<span><b>' + marked + '</b> of ' + ms.length + ' drivers marked</span><span>Cleaned <b>' + c('Cleaned')('Yes') + '</b> · not <b>' + c('Cleaned')('No') + '</b></span>' +
      '<span>Uniform not OK <b>' + c('Uniform')('No') + '</b></span><span>Alcohol fail <b class="' + (c('Alcohol')('Fail') ? 'neg-t' : '') + '">' + c('Alcohol')('Fail') + '</b></span>' +
      '<span class="muted">' + esc(fmtDate(C.date)) + ' · ' + ms.filter(m => m.saved).length + ' saved</span>';
  }
  function markAll() {
    let n = 0;
    C.meta.drivers.forEach(d => { const m = C.marks[d.DriverID]; if (m.saved) return; if (!m.Uniform) { m.Uniform = 'Yes'; n++; } if (canAlc() && !m.Alcohol) m.Alcohol = 'Pass'; m.dirty = true; });
    draw(); toast(n ? 'Marked uniform Yes' + (canAlc() ? ' and alcohol Pass' : '') + ' for ' + n + ' drivers. Change any that are not OK, then Save.' : 'Every driver is already marked.');
  }
  async function save() {
    const err = $('#cErr'), b = $('#cSave');
    err.hidden = true;
    const rows = C.meta.drivers.map(d => Object.assign({ DriverID: d.DriverID }, C.marks[d.DriverID])).filter(m => m.dirty && (m.Cleaned || m.Uniform || m.Alcohol) && !locked(m))
      .map(m => ({ DriverID: m.DriverID, VehicleID: m.VehicleID, Route: m.Route, Cleaned: m.Cleaned, Uniform: m.Uniform, Alcohol: m.Alcohol, Remarks: m.Remarks }));
    if (!rows.length) { err.textContent = 'Nothing new to save. Mark the drivers first.'; err.hidden = false; return; }
    const noBus = rows.filter(r => r.Cleaned && !r.VehicleID);
    if (noBus.length) { err.textContent = 'Choose the bus for: ' + noBus.map(r => C.meta.drivers.find(d => d.DriverID === r.DriverID).DriverName).join(', ') + '.'; err.hidden = false; return; }
    b.disabled = true; b.innerHTML = icon('loader', 'spin-i') + 'Saving...';
    try {
      const r = await api('/api/checks/save', { date: C.date, rows });
      const fails = rows.filter(x => x.Alcohol === 'Fail').length;
      toast('Saved: ' + r.added + ' new' + (r.updated ? ', ' + r.updated + ' changed' : '') + (fails ? '. ' + fails + ' alcohol fail(s) recorded.' : '.'));
      load();
    } catch (e) { err.textContent = e.message; err.hidden = false; b.disabled = false; b.innerHTML = icon('check') + 'Save checks'; }
  }

  // ------------------------------------------------------------ list
  const driverOptions = sel => (S.data.Drivers || []).slice().sort((a, b) => a.DriverName.localeCompare(b.DriverName))
    .map(d => '<option value="' + esc(d.DriverID) + '"' + (sel === d.DriverID ? ' selected' : '') + '>' + esc(d.DriverName) + (d.Active === 'No' ? ' (inactive)' : '') + '</option>').join('');
  const pill = (v, neg) => !v ? '<span class="muted">-</span>' : '<span class="pill ' + (v === neg ? 'bad' : 'good') + '">' + esc(v) + '</span>';
  function renderList() {
    setTitle('Checks list', 'Daily Entries');
    const st = C.list;
    $('#content').innerHTML = tabs('list') + '<div class="card"><div class="toolbar">' +
      '<label class="search input-icon"><span data-icon="search"></span><input class="input" id="lq" placeholder="Search driver, bus, route" value="' + esc(st.q) + '"></label>' +
      '<input class="input month" type="month" id="lMonth" value="' + esc(st.month) + '" title="Month (clear it for all months)">' +
      '<select id="lDrv"><option value="">All drivers</option>' + driverOptions(st.driver) + '</select>' +
      '<select id="lShow">' + [['', 'All checks'], ['fail', 'Alcohol fail'], ['notclean', 'Bus not cleaned'], ['uniform', 'Uniform not OK']].map(o => '<option value="' + o[0] + '"' + (st.show === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
      '<span class="grow"></span>' + (isSuper() ? '<button class="btn" id="lXl">' + icon('download') + 'Excel</button>' : '') + '</div><div id="lBody"><div class="loading">' + icon('loader') + 'Loading...</div></div></div>';
    TM.hydrate($('#content')); wireTabs();
    let t;
    $('#lq').oninput = e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; st.page = 1; loadList(); }, 350); };
    $('#lMonth').onchange = e => { st.month = e.target.value; st.page = 1; loadList(); };
    $('#lDrv').onchange = e => { st.driver = e.target.value; st.page = 1; loadList(); };
    $('#lShow').onchange = e => { st.show = e.target.value; st.page = 1; loadList(); };
    TM.searchSelect($('#lDrv'), 'Search driver');
    if ($('#lXl')) $('#lXl').onclick = download;
    loadList();
  }
  function query(extra) {
    const st = C.list, p = new URLSearchParams();
    if (st.month) { p.set('from', st.month + '-01'); p.set('to', TM.monthEnd(st.month)); }
    if (st.driver) p.set('driver', st.driver);
    if (st.show) p.set('show', st.show);
    if (st.q.trim()) p.set('q', st.q.trim());
    Object.entries(extra || {}).forEach(([k, v]) => p.set(k, v));
    return p.toString();
  }
  let seq = 0;
  async function loadList() {
    const st = C.list, box = $('#lBody'), my = ++seq;
    try {
      const r = await api('/api/checks/list?' + query({ page: st.page, per: 10 }));
      if (my !== seq || !$('#lBody')) return;
      st.page = r.page;
      const c = r.counts;
      box.innerHTML = '<div class="sum-bar"><span><b>' + fmtNum(r.total) + '</b> checks</span><span>Cleaned <b>' + fmtNum(c.cleaned) + '</b> · not <b>' + fmtNum(c.notCleaned) + '</b></span><span>Uniform not OK <b>' + fmtNum(c.uniformNo) + '</b></span><span>Alcohol pass <b>' + fmtNum(c.pass) + '</b> · fail <b class="' + (c.fail ? 'neg-t' : '') + '">' + fmtNum(c.fail) + '</b></span><span class="muted">' + (st.month ? TM.monthName(st.month) : 'All months') + ' · ' + fmtNum(r.allRows) + ' in the sheet</span></div>' +
        (r.rows.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Date</th><th>Driver</th><th>Vehicle</th><th>Route</th><th>Bus cleaned</th><th>Uniform</th><th>Alcohol</th><th>Remarks</th><th>Check ID</th></tr></thead><tbody>' +
          r.rows.map(x => '<tr class="' + (isAdmin() ? 'click' : '') + '" data-id="' + esc(x.CheckID) + '"><td class="key-cell">' + esc(fmtDate(x.Date)) + '</td><td><b>' + esc(x.DriverName) + '</b>' + (!x.DriverID ? ' <span class="chip muted-chip" title="Name as typed in the old app; not in the Driver master">not in master</span>' : '') + '</td><td>' + esc(x.VehicleNo || '-') + '</td><td>' + esc(x.Route || '-') + '</td>' +
            '<td>' + pill(x.Cleaned, 'No') + '</td><td>' + pill(x.Uniform, 'No') + '</td><td>' + pill(x.Alcohol, 'Fail') + '</td><td>' + esc(x.Remarks || '') + '</td><td class="id-cell">' + esc(x.CheckID) + (x.Source === 'AppSheet' ? '<br><small>old app</small>' : '') + '</td></tr>').join('') +
          '</tbody></table></div>' + TM.pager(r.page, r.pages, r.total, r.total) : '<div class="empty">' + icon('sparkle') + '<p>No checks match these filters.</p></div>');
      TM.labelCells(box);
      box.querySelectorAll('[data-page]').forEach(b => b.onclick = () => { st.page = Number(b.dataset.page); loadList(); });
      if (isAdmin()) box.querySelectorAll('tbody tr[data-id]').forEach(tr => tr.onclick = () => { const x = r.rows.find(y => y.CheckID === tr.dataset.id); if (x) edit(x); });
    } catch (e) { if (my === seq && $('#lBody')) box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
  function edit(x) {
    const d = TM.drawer('Daily check · ' + x.CheckID + (x.Source === 'AppSheet' ? ' · old app' : ''), x.DriverName + ' · ' + fmtDate(x.Date));
    const m = { VehicleID: x.VehicleID, Route: x.Route, Cleaned: x.Cleaned, Uniform: x.Uniform, Alcohol: x.Alcohol, Remarks: x.Remarks };
    const seg = (k, opts) => '<label class="field"><span>' + ({ Cleaned: 'Bus cleaned', Uniform: 'Uniform', Alcohol: 'Alcohol test' })[k] + '</span><div class="seg tog" data-k="' + k + '">' + opts.map(o => '<button type="button" data-v="' + o + '" class="' + (m[k] === o ? 'on ' + (o === 'No' || o === 'Fail' ? 'neg' : 'pos') : '') + '">' + o + '</button>').join('') + '</div></label>';
    const canSave = !!x.DriverID;
    d.form.innerHTML = (canSave ? '' : '<div class="readonly-note">' + icon('lock') + 'This old row\'s driver is not in the Driver master, so it can only be deleted.</div>') +
      '<label class="field"><span>Vehicle</span><select class="input" name="VehicleID">' + vehicleOptions(x.VehicleID) + '</select></label>' +
      '<label class="field"><span>Route</span><input class="input" name="Route" value="' + esc(x.Route || '') + '" style="text-transform:uppercase"></label>' +
      seg('Cleaned', ['Yes', 'No']) + seg('Uniform', ['Yes', 'No']) + seg('Alcohol', ['Pass', 'Fail']) +
      '<label class="field"><span>Remarks</span><input class="input" name="Remarks" value="' + esc(x.Remarks || '') + '"></label>' +
      '<div class="audit"><span>Entered by ' + esc(x.CreatedBy || '-') + (x.CreatedAt ? ' on ' + esc(x.CreatedAt) : '') + '</span>' + (x.UpdatedAt ? '<span>Last changed by ' + esc(x.UpdatedBy) + ' on ' + esc(x.UpdatedAt) + '</span>' : '') + '</div><div class="form-error" id="eErr" hidden></div>';
    d.form.querySelectorAll('.tog button').forEach(b => b.onclick = () => {
      const k = b.parentElement.dataset.k; m[k] = m[k] === b.dataset.v ? '' : b.dataset.v;
      b.parentElement.querySelectorAll('button').forEach(y => y.className = y.dataset.v === m[k] ? 'on ' + (y.dataset.v === 'No' || y.dataset.v === 'Fail' ? 'neg' : 'pos') : '');
    });
    d.foot.innerHTML = '<button class="btn btn-ghost btn-danger" type="button" id="eDel">' + icon('x') + 'Delete</button><span class="grow"></span><button class="btn" type="button" id="eCancel">Cancel</button>' + (canSave ? '<button class="btn btn-primary" type="button" id="eSave">' + icon('check') + 'Save</button>' : '');
    $('#eCancel').onclick = d.close;
    if ($('#eSave')) $('#eSave').onclick = async () => {
      const f = d.form, err = $('#eErr'); err.hidden = true;
      if (!m.Cleaned && !m.Uniform && !m.Alcohol) { err.textContent = 'Mark at least one item, or delete the check.'; err.hidden = false; return; }
      try {
        await api('/api/checks/save', { date: x.Date, rows: [{ DriverID: x.DriverID, VehicleID: f.VehicleID.value, Route: f.Route.value, Cleaned: m.Cleaned, Uniform: m.Uniform, Alcohol: m.Alcohol, Remarks: f.Remarks.value }] });
        d.close(); toast('Saved ' + x.CheckID + '.'); loadList();
      } catch (e) { err.textContent = e.message; err.hidden = false; }
    };
    $('#eDel').onclick = () => dialog('<h3>' + icon('alert') + 'Delete check ' + esc(x.CheckID) + '?</h3><p>' + esc(x.DriverName) + ', ' + esc(fmtDate(x.Date)) + '. The row is removed from the Google Sheet and cannot be brought back from the app.</p>' +
      '<div class="actions"><button class="btn" data-dclose>Keep it</button><button class="btn btn-primary" id="doDel">Delete check</button></div>', (dd, close) => {
      dd.querySelector('#doDel').onclick = async () => {
        try { await api('/api/checks/delete', { id: x.CheckID }); close(); d.close(); toast('Deleted ' + x.CheckID + '.'); loadList(); }
        catch (e) { close(); toast(e.message, true); }
      };
    });
  }
  async function download() {
    const b = $('#lXl'); b.disabled = true;
    try {
      const [X, r] = await Promise.all([loadXlsx(), api('/api/checks/list?' + query({ all: 1 }))]);
      TM.xlFile(X, 'Daily checks', ['Check ID', 'Date', 'Driver', 'Vehicle', 'Route', 'Bus cleaned', 'Uniform', 'Alcohol', 'Remarks', 'Source', 'Entered by', 'Entered at'],
        r.rows.map(x => [x.CheckID, fmtDate(x.Date), x.DriverName, x.VehicleNo, x.Route, x.Cleaned, x.Uniform, x.Alcohol, x.Remarks, x.Source === 'AppSheet' ? 'Old app' : 'App', x.CreatedBy, x.CreatedAt]),
        'Daily checks ' + (C.list.month || 'all') + ' ' + todayIso() + '.xlsx');
    } catch (e) { toast(e.message, true); }
    finally { b.disabled = false; }
  }

  // ------------------------------------------------------------ monthly report + cleaning payment
  function renderReport() {
    setTitle('Cleaning & Alcohol', 'Reports');
    $('#content').innerHTML = tabs('report') + '<div class="card"><div class="toolbar"><label class="field-inline"><span>Month</span><input class="input month" type="month" id="rMonth" value="' + esc(C.rMonth) + '" max="' + todayIso().slice(0, 7) + '"></label><span class="grow"></span>' +
      '<button class="btn" id="rPrint">' + icon('file') + 'Print</button>' + (isSuper() ? '<button class="btn" id="rXl">' + icon('download') + 'Excel</button>' : '') + '</div><div id="rBody"><div class="loading">' + icon('loader') + 'Loading...</div></div></div>';
    wireTabs();
    $('#rMonth').onchange = e => { if (e.target.value) { C.rMonth = e.target.value; loadReport(); } };
    $('#rPrint').onclick = () => window.print();
    loadReport();
  }
  async function loadReport() {
    const box = $('#rBody');
    try {
      const r = await api('/api/checks/report?month=' + C.rMonth), p = r.pay, label = TM.monthName(r.month);
      const payCard = '<div class="pay-box no-print">' + (p ? '<span>Cleaning payment for ' + esc(label) + ': <b>' + rs(p.MonthlyAmount) + '</b> a month for <b>' + p.WorkingDays + '</b> working days</span>' : '<span><b>Cleaning payment not set for ' + esc(label) + '.</b> Enter the working days and the monthly amount to see the payment.</span>') +
        (isAdmin() ? '<span class="pay-form"><input class="input sm" type="number" id="pDays" min="1" max="31" placeholder="Working days" value="' + (p ? p.WorkingDays : '') + '"><input class="input sm" type="number" id="pAmt" min="0" step="any" placeholder="Monthly amount ₹" value="' + (p ? p.MonthlyAmount : '') + '"><button class="btn btn-sm btn-primary" id="pSave">' + icon('check') + 'Save</button></span>' : '') + '</div>';
      const tot = r.rows.reduce((a, x) => { ['days', 'cleanDays', 'notCleaned', 'uniformNo', 'pass', 'fail'].forEach(k => { a[k] += x[k]; }); return a; }, { days: 0, cleanDays: 0, notCleaned: 0, uniformNo: 0, pass: 0, fail: 0 });
      box.innerHTML = '<div class="print-title"><h2>Bus cleaning and alcohol check · ' + esc(label) + '</h2>' + (p ? '<p>Cleaning payment ' + rs(p.MonthlyAmount) + ' a month for ' + p.WorkingDays + ' working days</p>' : '') + '</div>' + payCard +
        '<div class="sum-bar"><span><b>' + r.rows.length + '</b> drivers</span><span>Days cleaned <b>' + fmtNum(tot.cleanDays) + '</b></span><span>Alcohol fail <b class="' + (tot.fail ? 'neg-t' : '') + '">' + tot.fail + '</b></span>' + (p ? '<span>Cleaning payment <b>' + rs(r.totalPayable) + '</b></span>' : '') + '</div>' +
        (r.rows.length ? '<div class="table-wrap"><table class="grid report"><thead><tr><th>Driver</th><th>Emp ID</th><th>Bus</th><th class="num">Days checked</th><th class="num">Days cleaned</th><th class="num">Not cleaned</th><th class="num">Uniform not OK</th><th class="num">Alcohol pass</th><th class="num">Alcohol fail</th><th class="num">Cleaning pay</th></tr></thead><tbody>' +
          r.rows.map(x => '<tr><td class="key-cell">' + esc(x.DriverName) + (!x.DriverID ? ' <small class="muted">(not in master)</small>' : '') + '</td><td>' + esc(x.EmployeeID || '-') + '</td><td>' + esc(x.bus || '-') + '</td><td class="num">' + x.days + '</td><td class="num"><b>' + x.cleanDays + '</b></td><td class="num">' + (x.notCleaned || '-') + '</td><td class="num">' + (x.uniformNo || '-') + '</td><td class="num">' + (x.pass || '-') + '</td><td class="num">' + (x.fail ? '<b class="neg-t">' + x.fail + '</b>' : '-') + '</td><td class="num"><b>' + (x.payable === null ? '-' : rs(x.payable)) + '</b></td></tr>').join('') +
          '<tr class="total"><td>Total</td><td></td><td></td><td class="num">' + tot.days + '</td><td class="num">' + tot.cleanDays + '</td><td class="num">' + tot.notCleaned + '</td><td class="num">' + tot.uniformNo + '</td><td class="num">' + tot.pass + '</td><td class="num">' + tot.fail + '</td><td class="num">' + (p ? rs(r.totalPayable) : '-') + '</td></tr></tbody></table></div>' +
          (r.fails.length ? '<h3 class="sec-title" style="margin:22px 0 10px">Alcohol test fails<small>' + esc(label) + '</small></h3><div class="table-wrap"><table class="grid report"><thead><tr><th>Date</th><th>Driver</th><th>Vehicle</th><th>Remarks</th><th>Check ID</th></tr></thead><tbody>' +
            r.fails.map(f => '<tr><td>' + esc(fmtDate(f.Date)) + '</td><td>' + esc(f.DriverName) + '</td><td>' + esc(f.VehicleNo || '-') + '</td><td>' + esc(f.Remarks || '') + '</td><td class="id-cell">' + esc(f.CheckID) + '</td></tr>').join('') + '</tbody></table></div>' : '')
          : '<div class="empty">' + icon('sparkle') + '<p>No checks in ' + esc(label) + '.</p></div>') +
        '<p class="foot-note">Cleaning pay = monthly amount × days cleaned ÷ working days (at most the full amount). A day counts once even when the driver has two checks that day. Linking a fail to a disciplinary action comes with Disciplinary Actions (Phase 6).</p>';
      if ($('#pSave')) $('#pSave').onclick = async () => {
        try { const x = await api('/api/checks/pay', { row: { Month: r.month, WorkingDays: $('#pDays').value, MonthlyAmount: $('#pAmt').value } }); S.data.CleaningPay = x.rows; toast('Cleaning payment saved for ' + label + '.'); loadReport(); }
        catch (e) { toast(e.message, true); }
      };
      if ($('#rXl')) $('#rXl').onclick = async () => {
        try { const X = await loadXlsx(); TM.xlFile(X, 'Cleaning and alcohol', ['Driver', 'Emp ID', 'Bus', 'Days checked', 'Days cleaned', 'Not cleaned', 'Uniform not OK', 'Alcohol pass', 'Alcohol fail', 'Cleaning pay'],
          r.rows.map(x => [x.DriverName, x.EmployeeID, x.bus, x.days, x.cleanDays, x.notCleaned, x.uniformNo, x.pass, x.fail, x.payable === null ? '' : x.payable]), 'Cleaning and alcohol ' + r.month + '.xlsx'); }
        catch (e) { toast(e.message, true); }
      };
    } catch (e) { box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
})();
