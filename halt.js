/* Halt / food allowance (Phase 4): entry, list and the monthly driver summary.
   Amount: fixed (App Settings > HaltAllowanceMode = Fixed, HaltFixedAmount) or typed on each entry (Manual). */
(function () {
  'use strict';
  const TM = window.TM;
  const { api, S, $, esc, icon, toast, dialog, setTitle, fmtNum, fmtDate, todayIso, isAdmin, isSuper, canView, loadXlsx } = TM;

  const H = { meta: null, list: { month: todayIso().slice(0, 7), driver: '', q: '', page: 1 }, sMonth: todayIso().slice(0, 7) };
  const canAdd = () => isAdmin() || (S.user.Screens || []).includes('Halt Allowance');
  const rs = v => (v === '' || v === null || v === undefined) ? '-' : '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });

  TM.pages.halt = function (view) {
    if (!canView() && !canAdd()) { location.hash = '#/home'; return; }
    if (view === 'summary' && canView()) return renderSummary();
    renderHalt();
  };
  function tabs(on) {
    if (!canView()) return '';
    return '<div class="seg page-tabs">' + [['', 'Halt entries', 'food'], ['summary', 'Driver summary', 'chart']]
      .map(t => '<button type="button" data-go="' + t[0] + '" class="' + (on === t[0] ? 'on' : '') + '">' + icon(t[2]) + esc(t[1]) + '</button>').join('') + '</div>';
  }
  function wireTabs() { document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { location.hash = '#/halt' + (b.dataset.go ? '/' + b.dataset.go : ''); }); }

  async function renderHalt() {
    setTitle('Halt Allowance', 'Daily Entries');
    $('#content').innerHTML = tabs('') + '<div class="stack">' +
      (canAdd() ? '<div class="card card-pad" id="hFormCard"><div class="loading" style="padding:20px">' + icon('loader') + 'Loading...</div></div>' : '') +
      (canView() ? '<div class="card" id="hListCard"></div>' : '<div class="card card-pad" id="hMine"></div>') + '</div>';
    wireTabs();
    if (canView()) drawListShell();
    try {
      H.meta = await api('/api/halts/meta');
      if (canAdd()) drawForm();
      if (!canView()) drawMine();
    } catch (e) { const c = $('#hFormCard') || $('#hMine'); if (c) c.innerHTML = '<div class="form-error">' + esc(e.message) + '</div>'; }
  }
  const driverOptions = (sel, all) => '<option value="">Choose driver</option>' + (S.data.Drivers || []).filter(d => all || d.Active !== 'No' || d.DriverID === sel).sort((a, b) => a.DriverName.localeCompare(b.DriverName))
    .map(d => '<option value="' + esc(d.DriverID) + '"' + (sel === d.DriverID ? ' selected' : '') + '>' + esc(d.DriverName) + ' · ' + esc(d.EmployeeID) + '</option>').join('');
  const vehicleOptions = sel => '<option value="">No vehicle</option>' + (S.data.Vehicles || []).filter(v => v.Active !== 'No' || v.VehicleID === sel).sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo))
    .map(v => '<option value="' + esc(v.VehicleID) + '"' + (sel === v.VehicleID ? ' selected' : '') + '>' + esc(v.VehicleNo) + ' · ' + esc(v.VehicleType) + '</option>').join('');
  function fields(k, edit) {
    const rule = H.meta.rule, fixed = rule.fixed && !edit;
    return '<label class="field"><span>Date<i class="req">*</i></span><input class="input" type="date" name="Date" max="' + esc(H.meta.today) + '" value="' + esc(k.Date || H.meta.today) + '"></label>' +
      '<label class="field"><span>Driver<i class="req">*</i></span><select class="input" name="DriverID">' + driverOptions(k.DriverID, edit) + '</select></label>' +
      '<label class="field"><span>Vehicle</span><select class="input" name="VehicleID">' + vehicleOptions(k.VehicleID) + '</select></label>' +
      '<label class="field"><span>Halt location<i class="req">*</i></span><input class="input" name="Location" list="hPlaces" value="' + esc(k.Location || '') + '" placeholder="e.g. CHENNAI" style="text-transform:uppercase"><datalist id="hPlaces">' + (H.meta.places || []).map(p => '<option value="' + esc(p) + '">').join('') + '</datalist></label>' +
      '<label class="field"><span>Amount (₹)<i class="req">*</i></span><input class="input" type="number" inputmode="decimal" step="any" min="0" name="Amount" value="' + esc(fixed ? rule.amount : (k.Amount ?? '')) + '"' + (fixed ? ' disabled' : '') + '>' + (fixed ? '<small class="muted">Fixed amount (App Settings)</small>' : '') + '</label>' +
      '<label class="field span-3"><span>Remarks</span><input class="input" name="Remarks" placeholder="Optional" value="' + esc(k.Remarks || '') + '"></label>';
  }
  function wire(f) {
    TM.searchSelect(f.DriverID, 'Search driver'); TM.searchSelect(f.VehicleID, 'Search vehicle');
    f.Location.addEventListener('input', () => { const p = f.Location.selectionStart; f.Location.value = f.Location.value.toUpperCase(); try { f.Location.setSelectionRange(p, p); } catch (e) { /* ignore */ } });
  }
  const rowOf = f => ({ Date: f.Date.value, DriverID: f.DriverID.value, VehicleID: f.VehicleID.value, Location: f.Location.value, Amount: f.Amount.value, Remarks: f.Remarks.value });
  function drawForm(keep) {
    const card = $('#hFormCard'); if (!card) return;
    const rule = H.meta.rule;
    card.innerHTML = '<h3 class="sec-title">' + icon('plus') + 'New halt / food allowance<small>' + (rule.fixed ? 'Fixed amount ' + rs(rule.amount) + ' per halt' : 'Amount typed on each entry') + '</small></h3>' +
      '<form id="hForm" class="trip-form" novalidate autocomplete="off">' + fields(keep || {}, false) +
      '<div class="form-error span-all" id="hErr" hidden></div><div class="span-all trip-actions"><button class="btn btn-primary" type="submit" id="hSave">' + icon('check') + 'Save</button><button class="btn btn-ghost" type="button" id="hClear">Clear</button></div></form>';
    const f = $('#hForm');
    wire(f);
    $('#hClear').onclick = () => drawForm({ Date: f.Date.value });
    f.onsubmit = ev => { ev.preventDefault(); save(f, false); };
  }
  async function save(f, confirm) {
    const err = $('#hErr'), b = $('#hSave'); err.hidden = true;
    const row = rowOf(f);
    const miss = [['Date', 'date'], ['DriverID', 'driver'], ['Location', 'halt location']].filter(x => !String(row[x[0]]).trim()).map(x => x[1]);
    if (!H.meta.rule.fixed && !String(row.Amount).trim()) miss.push('amount');
    if (miss.length) { err.textContent = 'Please fill in: ' + miss.join(', ') + '.'; err.hidden = false; return; }
    b.disabled = true; b.innerHTML = icon('loader', 'spin-i') + 'Saving...';
    try {
      const r = await api('/api/halts/save', { row, confirm });
      H.meta.mine.unshift(r.entry);
      toast('Saved ' + r.id + ' · ' + r.entry.DriverName + ' · ' + rs(r.entry.Amount) + '.');
      drawForm({ Date: row.Date });
      if (canView()) loadList(); else drawMine();
    } catch (e) {
      b.disabled = false; b.innerHTML = icon('check') + 'Save';
      if (e.code === 'CONFIRM') return TM.confirmBox(e.message, () => save(f, true));
      err.textContent = e.message; err.hidden = false;
    }
  }
  function drawMine() {
    const c = $('#hMine'); if (!c) return;
    const rows = (H.meta && H.meta.mine) || [];
    c.innerHTML = '<h3 class="sec-title">' + icon('history') + 'Your recent entries<small>Saved entries cannot be changed. Ask an Admin if one is wrong.</small></h3>' +
      (rows.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Date</th><th>Driver</th><th>Vehicle</th><th>Location</th><th class="num">Amount</th></tr></thead><tbody>' +
        rows.slice(0, 30).map(r => '<tr><td class="key-cell">' + esc(fmtDate(r.Date)) + '</td><td>' + esc(r.DriverName) + '</td><td>' + esc(r.VehicleNo || '-') + '</td><td>' + esc(r.Location) + '</td><td class="num"><b>' + rs(r.Amount) + '</b></td></tr>').join('') +
        '</tbody></table></div>' : '<div class="empty" style="padding:24px">' + icon('food') + '<p>No entries yet.</p></div>');
    TM.labelCells(c);
  }

  // ------------------------------------------------------------ list
  function drawListShell() {
    const st = H.list, c = $('#hListCard');
    c.innerHTML = '<div class="toolbar"><label class="search input-icon"><span data-icon="search"></span><input class="input" id="hq" placeholder="Search driver, place" value="' + esc(st.q) + '"></label>' +
      '<input class="input month" type="month" id="hMonthF" value="' + esc(st.month) + '" title="Month (clear it for all months)">' +
      '<select id="hDrv"><option value="">All drivers</option>' + driverOptions(st.driver, true).replace('<option value="">Choose driver</option>', '') + '</select><span class="grow"></span>' +
      (isSuper() ? '<button class="btn" id="hXl">' + icon('download') + 'Excel</button>' : '') + '</div><div id="hBody"><div class="loading">' + icon('loader') + 'Loading...</div></div>';
    TM.hydrate(c);
    let t;
    $('#hq').oninput = e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; st.page = 1; loadList(); }, 350); };
    $('#hMonthF').onchange = e => { st.month = e.target.value; st.page = 1; loadList(); };
    $('#hDrv').onchange = e => { st.driver = e.target.value; st.page = 1; loadList(); };
    TM.searchSelect($('#hDrv'), 'Search driver');
    if ($('#hXl')) $('#hXl').onclick = download;
    loadList();
  }
  function query(extra) {
    const st = H.list, p = new URLSearchParams();
    if (st.month) { p.set('from', st.month + '-01'); p.set('to', TM.monthEnd(st.month)); }
    if (st.driver) p.set('driver', st.driver);
    if (st.q.trim()) p.set('q', st.q.trim());
    Object.entries(extra || {}).forEach(([k, v]) => p.set(k, v));
    return p.toString();
  }
  let seq = 0;
  async function loadList() {
    const st = H.list, box = $('#hBody'); if (!box) return;
    const my = ++seq;
    try {
      const r = await api('/api/halts/list?' + query({ page: st.page, per: 10 }));
      if (my !== seq || !$('#hBody')) return;
      st.page = r.page;
      box.innerHTML = '<div class="sum-bar"><span><b>' + fmtNum(r.total) + '</b> entries</span><span>Amount <b>' + rs(r.amount) + '</b></span><span class="muted">' + (st.month ? TM.monthName(st.month) : 'All months') + '</span></div>' +
        (r.rows.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Date</th><th>Driver</th><th>Vehicle</th><th>Location</th><th class="num">Amount</th><th>Remarks</th><th>ID</th></tr></thead><tbody>' +
          r.rows.map(x => '<tr class="' + (isAdmin() ? 'click' : '') + '" data-id="' + esc(x.HaltID) + '"><td class="key-cell">' + esc(fmtDate(x.Date)) + '</td><td><b>' + esc(x.DriverName) + '</b></td><td>' + esc(x.VehicleNo || '-') + '</td><td>' + esc(x.Location) + '</td><td class="num"><b>' + rs(x.Amount) + '</b></td><td>' + esc(x.Remarks || '') + '</td><td class="id-cell">' + esc(x.HaltID) + '</td></tr>').join('') +
          '</tbody></table></div>' + TM.pager(r.page, r.pages, r.total, r.total) : '<div class="empty">' + icon('food') + '<p>No halt entries match these filters.</p></div>');
      TM.labelCells(box);
      box.querySelectorAll('[data-page]').forEach(b => b.onclick = () => { st.page = Number(b.dataset.page); loadList(); });
      if (isAdmin()) box.querySelectorAll('tbody tr[data-id]').forEach(tr => tr.onclick = () => { const x = r.rows.find(y => y.HaltID === tr.dataset.id); if (x) edit(x); });
    } catch (e) { if (my === seq && $('#hBody')) box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
  async function download() {
    const b = $('#hXl'); b.disabled = true;
    try {
      const [X, r] = await Promise.all([loadXlsx(), api('/api/halts/list?' + query({ all: 1 }))]);
      TM.xlFile(X, 'Halt allowance', ['ID', 'Date', 'Driver', 'Vehicle', 'Location', 'Amount', 'Remarks', 'Entered by', 'Entered at'],
        r.rows.map(x => [x.HaltID, fmtDate(x.Date), x.DriverName, x.VehicleNo, x.Location, x.Amount, x.Remarks, x.CreatedBy, x.CreatedAt]), 'Halt allowance ' + (H.list.month || 'all') + ' ' + todayIso() + '.xlsx');
    } catch (e) { toast(e.message, true); }
    finally { b.disabled = false; }
  }
  function edit(x) {
    const d = TM.drawer('Halt · ' + x.HaltID, x.DriverName + ' · ' + fmtDate(x.Date));
    d.form.innerHTML = '<div class="grid-2 tight">' + fields(x, true) + '</div><div class="audit"><span>Entered by ' + esc(x.CreatedBy || '-') + (x.CreatedAt ? ' on ' + esc(x.CreatedAt) : '') + '</span>' + (x.UpdatedAt ? '<span>Last changed by ' + esc(x.UpdatedBy) + ' on ' + esc(x.UpdatedAt) + '</span>' : '') + '</div><div class="form-error" id="eErr" hidden></div>';
    d.foot.innerHTML = '<button class="btn btn-ghost btn-danger" type="button" id="eDel">' + icon('x') + 'Delete</button><span class="grow"></span><button class="btn" type="button" id="eCancel">Cancel</button><button class="btn btn-primary" type="button" id="eSave">' + icon('check') + 'Save</button>';
    const f = d.form; wire(f);
    $('#eCancel').onclick = d.close;
    const go = async confirm => {
      const err = $('#eErr'); err.hidden = true;
      try { await api('/api/halts/save', { row: Object.assign(rowOf(f), { HaltID: x.HaltID }), confirm }); d.close(); toast('Saved ' + x.HaltID + '.'); loadList(); }
      catch (e) { if (e.code === 'CONFIRM') return TM.confirmBox(e.message, () => go(true)); err.textContent = e.message; err.hidden = false; }
    };
    $('#eSave').onclick = () => go(false);
    $('#eDel').onclick = () => dialog('<h3>' + icon('alert') + 'Delete ' + esc(x.HaltID) + '?</h3><p>' + esc(x.DriverName) + ', ' + esc(fmtDate(x.Date)) + ', ' + esc(x.Location) + ', ' + rs(x.Amount) + '. The row is removed from the Google Sheet.</p>' +
      '<div class="actions"><button class="btn" data-dclose>Keep it</button><button class="btn btn-primary" id="doDel">Delete</button></div>', (dd, close) => {
      dd.querySelector('#doDel').onclick = async () => {
        try { await api('/api/halts/delete', { id: x.HaltID }); close(); d.close(); toast('Deleted ' + x.HaltID + '.'); loadList(); }
        catch (e) { close(); toast(e.message, true); }
      };
    });
  }

  // ------------------------------------------------------------ driver summary
  function renderSummary() {
    setTitle('Halt summary', 'Reports');
    $('#content').innerHTML = tabs('summary') + '<div class="card"><div class="toolbar"><label class="field-inline"><span>Month</span><input class="input month" type="month" id="sMonth" value="' + esc(H.sMonth) + '" max="' + todayIso().slice(0, 7) + '"></label><span class="grow"></span>' +
      '<button class="btn" id="rPrint">' + icon('file') + 'Print</button>' + (isSuper() ? '<button class="btn" id="rXl">' + icon('download') + 'Excel</button>' : '') + '</div><div id="rBody"><div class="loading">' + icon('loader') + 'Loading...</div></div></div>';
    wireTabs();
    $('#sMonth').onchange = e => { if (e.target.value) { H.sMonth = e.target.value; loadSummary(); } };
    $('#rPrint').onclick = () => window.print();
    loadSummary();
  }
  async function loadSummary() {
    const box = $('#rBody');
    try {
      const r = await api('/api/halts/summary?month=' + H.sMonth), label = TM.monthName(H.sMonth);
      box.innerHTML = '<div class="print-title"><h2>Halt / food allowance · ' + esc(label) + '</h2></div>' +
        '<div class="sum-bar"><span><b>' + r.rows.length + '</b> drivers</span><span>Halts <b>' + fmtNum(r.rows.reduce((s, x) => s + x.halts, 0)) + '</b></span><span>Total <b>' + rs(r.total) + '</b></span></div>' +
        (r.rows.length ? '<div class="table-wrap"><table class="grid report"><thead><tr><th>Driver</th><th>Emp ID</th><th class="num">Halts</th><th>Main places</th><th class="num">Amount</th></tr></thead><tbody>' +
          r.rows.map(x => '<tr><td class="key-cell">' + esc(x.DriverName) + '</td><td>' + esc(x.EmployeeID || '-') + '</td><td class="num">' + x.halts + '</td><td>' + esc(x.places) + '</td><td class="num"><b>' + rs(x.amount) + '</b></td></tr>').join('') +
          '<tr class="total"><td>Total</td><td></td><td class="num">' + r.rows.reduce((s, x) => s + x.halts, 0) + '</td><td></td><td class="num">' + rs(r.total) + '</td></tr></tbody></table></div>'
          : '<div class="empty">' + icon('food') + '<p>No halt entries in ' + esc(label) + '.</p></div>');
      if ($('#rXl')) $('#rXl').onclick = async () => {
        try { const X = await loadXlsx(); TM.xlFile(X, 'Halt summary', ['Driver', 'Emp ID', 'Halts', 'Main places', 'Amount'], r.rows.map(x => [x.DriverName, x.EmployeeID, x.halts, x.places, x.amount]), 'Halt summary ' + H.sMonth + '.xlsx'); }
        catch (e) { toast(e.message, true); }
      };
    } catch (e) { box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
})();
