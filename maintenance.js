/* Maintenance: bill entry (per vehicle or "All Vehicles"), bill list and the cost summary (Phase 3). */
(function () {
  'use strict';
  const TM = window.TM;
  const { api, S, $, esc, icon, toast, dialog, setTitle, fmtNum, fmtDate, todayIso, isAdmin, isSuper, canView, loadXlsx } = TM;

  const ALL = 'ALL';
  const M = { meta: null, list: { month: todayIso().slice(0, 7), vehicle: '', vendor: '', location: '', q: '', page: 1 }, sMonth: todayIso().slice(0, 7), sYear: false };
  const canAdd = () => isAdmin() || (S.user.Screens || []).includes('Maintenance');
  const vehicles = () => (S.data.Vehicles || []);
  const vendors = () => (S.data.Vendors || []);
  const vehOf = id => vehicles().find(v => v.VehicleID === id);
  const n = v => (v === '' || v === null || v === undefined) ? '-' : fmtNum(v);
  const rs = v => (v === '' || v === null || v === undefined) ? '-' : '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const r2 = x => Math.round(x * 100) / 100;

  TM.pages.maintenance = function (view) {
    if (!canView() && !canAdd()) { location.hash = '#/home'; return; }
    if (view === 'summary' && canView()) return renderSummary();
    renderMaint();
  };
  function tabs(on) {
    if (!canView()) return '';
    return '<div class="seg page-tabs">' + [['', 'Bills', 'wrench'], ['summary', 'Cost summary', 'chart']]
      .map(t => '<button type="button" data-go="' + t[0] + '" class="' + (on === t[0] ? 'on' : '') + '">' + icon(t[2]) + esc(t[1]) + '</button>').join('') + '</div>';
  }
  function wireTabs() { document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { location.hash = '#/maintenance' + (b.dataset.go ? '/' + b.dataset.go : ''); }); }

  async function renderMaint() {
    setTitle('Maintenance', 'Maintenance and Assets');
    $('#content').innerHTML = tabs('') + '<div class="stack">' +
      (canAdd() ? '<div class="card card-pad" id="mFormCard"><div class="loading" style="padding:20px">' + icon('loader') + 'Loading...</div></div>' : '') +
      (canView() ? '<div class="card" id="mListCard"></div>' : '<div class="card card-pad" id="mMine"></div>') + '</div>';
    wireTabs();
    if (canView()) drawListShell();
    try {
      M.meta = await api('/api/maint/meta');
      if (canAdd()) drawForm();
      if (!canView()) drawMine();
    } catch (e) { const c = $('#mFormCard') || $('#mMine'); if (c) c.innerHTML = '<div class="form-error">' + esc(e.message) + '</div>'; }
  }

  function vehicleOptions(sel, all) {
    const vs = vehicles().filter(v => all || v.Active !== 'No');
    return '<optgroup label="Common bill"><option value="' + ALL + '"' + (sel === ALL ? ' selected' : '') + '>ALL VEHICLES (common bill)</option></optgroup>' +
      ['Bus', 'Car', 'Goods Vehicle', 'Two Wheeler', 'Other'].map(g => ({ g, list: vs.filter(v => v.VehicleType === g).sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo)) })).filter(x => x.list.length)
        .map(x => '<optgroup label="' + esc(x.g) + '">' + x.list.map(v => '<option value="' + esc(v.VehicleID) + '"' + (sel === v.VehicleID ? ' selected' : '') + '>' + esc(v.VehicleNo) + (v.MakeModel ? ' · ' + esc(v.MakeModel) : '') + '</option>').join('') + '</optgroup>').join('');
  }
  // Vendors used for maintenance first, then the others.
  function vendorOptions(sel, all) {
    const vs = vendors().filter(v => all || v.Active !== 'No').sort((a, b) => a.VendorName.localeCompare(b.VendorName));
    const main = vs.filter(v => String(v.UsedFor || '').includes('Maintenance')), rest = vs.filter(v => !String(v.UsedFor || '').includes('Maintenance'));
    const opt = v => '<option value="' + esc(v.VendorID) + '"' + (sel === v.VendorID ? ' selected' : '') + '>' + esc(v.VendorName) + (v.Address ? ' · ' + esc(v.Address) : '') + '</option>';
    return (main.length ? '<optgroup label="Maintenance vendors">' + main.map(opt).join('') + '</optgroup>' : '') + (rest.length ? '<optgroup label="Other vendors">' + rest.map(opt).join('') + '</optgroup>' : '');
  }
  function fields(k, edit) {
    const oldVeh = edit && !k.VehicleID, oldVen = edit && !k.VendorID, oldBill = edit && k.Source && k.Source !== 'App';
    return '<label class="field"><span>Date<i class="req">*</i></span><input class="input" type="date" name="Date" max="' + esc(M.meta.today) + '" value="' + esc(k.Date || M.meta.today) + '"></label>' +
      '<label class="field"><span>Vehicle<i class="req">*</i></span><select class="input" name="VehicleID">' + (oldVeh ? '<option value="">' + esc(k.VehicleNo || '-') + ' (not in the Vehicle master)</option>' : '<option value="">Choose vehicle</option>') + vehicleOptions(k.VehicleID, edit) + '</select></label>' +
      '<label class="field"><span>Work done at</span><select class="input" name="WorkLocation">' + ['Internal', 'External', 'Showroom'].map(w => '<option' + ((k.WorkLocation || 'Internal') === w ? ' selected' : '') + '>' + w + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Vendor<i class="req">*</i></span><select class="input" name="VendorID">' + (oldVen ? '<option value="">' + esc(k.VendorName || '-') + ' (old name, not in Vendors)</option>' : '<option value="">Choose vendor</option>') + vendorOptions(k.VendorID, edit) + '</select></label>' +
      '<label class="field"><span>Bill number</span><input class="input" name="BillNo" value="' + esc(k.BillNo || '') + '" placeholder="Optional" style="text-transform:uppercase"></label>' +
      '<label class="field"><span>Bill date</span><input class="input" type="date" name="BillDate" max="' + esc(M.meta.today) + '" value="' + esc(k.BillDate || '') + '"></label>' +
      '<label class="field span-all"><span>What was done (description)<i class="req">*</i></span><input class="input" name="Description" list="mDescList" value="' + esc(k.Description || '') + '" placeholder="e.g. CLUTCH PLATE CHANGE, BRAKE LINER, OIL SERVICE" style="text-transform:uppercase">' +
        '<datalist id="mDescList">' + (M.meta.descriptions || []).map(x => '<option value="' + esc(x) + '">').join('') + '</datalist></label>' +
      '<label class="field"><span>Spare amount (₹)</span><input class="input" type="number" inputmode="decimal" step="any" min="0" name="SpareAmount" value="' + esc(k.SpareAmount ?? '') + '"></label>' +
      '<label class="field"><span>Labour amount (₹)</span><input class="input" type="number" inputmode="decimal" step="any" min="0" name="LabourAmount" value="' + esc(k.LabourAmount ?? '') + '"></label>' +
      '<label class="field"><span>Bill total (₹)<i class="req">*</i></span><input class="input" type="number" inputmode="decimal" step="any" min="0" name="TotalAmount" value="' + esc(k.TotalAmount ?? '') + '"><small class="muted">Spare + labour, or type the total</small></label>' +
      '<label class="field m-odo"><span>Odometer at service (km)' + (oldBill ? '' : '<i class="req">*</i>') + '</span><input class="input" type="number" inputmode="decimal" step="any" name="OdometerKM" value="' + esc(k.OdometerKM ?? '') + '"' + (oldBill ? ' placeholder="Optional (old bill)"' : '') + '><small class="m-last">&nbsp;</small></label>' +
      '<label class="field span-2"><span>Remarks</span><input class="input" name="Remarks" placeholder="Optional" value="' + esc(k.Remarks || '') + '"></label>';
  }
  function wire(f) {
    TM.searchSelect(f.VehicleID, 'Search vehicle, or type "all"');
    TM.searchSelect(f.VendorID, 'Search vendor');
    const calc = () => {
        const id = f.VehicleID.value, all = id === ALL, t = M.meta.trip[id];
      f.querySelector('.m-odo').hidden = all;
      f.querySelector('.m-last').innerHTML = t && !all ? 'Last trip end km ' + fmtNum(t.km) + ' (' + esc(fmtDate(t.d)) + ')' : all ? '' : '&nbsp;';
    };
    f.VehicleID.addEventListener('change', calc);
    // Spare + labour fill the total; with neither, the total is typed.
    ['SpareAmount', 'LabourAmount'].forEach(k => f[k].addEventListener('input', () => { if (f.SpareAmount.value !== '' || f.LabourAmount.value !== '') f.TotalAmount.value = r2((Number(f.SpareAmount.value) || 0) + (Number(f.LabourAmount.value) || 0)); }));
    ['Description', 'BillNo'].forEach(k => f[k].addEventListener('input', () => { const p = f[k].selectionStart; f[k].value = f[k].value.toUpperCase(); try { f[k].setSelectionRange(p, p); } catch (e) { /* not a text field */ } }));
    calc();
  }
  const rowOf = f => ({ Date: f.Date.value, VehicleID: f.VehicleID.value, WorkLocation: f.WorkLocation.value, VendorID: f.VendorID.value, BillNo: f.BillNo.value, BillDate: f.BillDate.value,
    Description: f.Description.value, SpareAmount: f.SpareAmount.value, LabourAmount: f.LabourAmount.value, TotalAmount: f.TotalAmount.value, OdometerKM: f.VehicleID.value === ALL ? '' : f.OdometerKM.value, Remarks: f.Remarks.value });

  function drawForm(keep) {
    const card = $('#mFormCard'); if (!card) return;
    card.innerHTML = '<h3 class="sec-title">' + icon('plus') + 'New maintenance bill<small>Choose "ALL VEHICLES" for a common bill</small></h3>' +
      '<form id="mForm" class="trip-form" novalidate autocomplete="off">' + fields(keep || {}, false) +
      '<div class="span-2" id="mFile"></div>' +
      '<div class="form-error span-all" id="mErr" hidden></div>' +
      '<div class="span-all trip-actions"><button class="btn btn-primary" type="submit" id="mSave">' + icon('check') + 'Save bill</button><button class="btn btn-ghost" type="button" id="mClear">Clear</button></div></form>';
    const f = $('#mForm');
    wire(f);
    M.file = TM.fileField('bill', null, 'Bill photo'); $('#mFile').appendChild(M.file.el);
    $('#mClear').onclick = () => drawForm({ Date: f.Date.value });
    f.onsubmit = ev => { ev.preventDefault(); save(f, false); };
    f.VehicleID.parentNode.querySelector('.ss-btn').focus();
  }
  async function save(f, confirm) {
    const err = $('#mErr'), b = $('#mSave');
    err.hidden = true;
    const row = rowOf(f);
    if (M.file && M.file.get().key) row.BillFile = M.file.get().key;
    const miss = [['Date', 'date'], ['VehicleID', 'vehicle'], ['VendorID', 'vendor'], ['Description', 'description']].filter(x => String(row[x[0]]).trim() === '').map(x => x[1]);
    if (String(row.TotalAmount).trim() === '') miss.push('bill total');
    if (row.VehicleID !== ALL && String(row.OdometerKM).trim() === '') miss.push('odometer km');
    if (miss.length) { err.textContent = 'Please fill in: ' + miss.join(', ') + '.'; err.hidden = false; return; }
    b.disabled = true; b.innerHTML = icon('loader', 'spin-i') + 'Saving...';
    try {
      const r = await api('/api/maint/save', { row, confirm });
      M.meta.mine.unshift(r.entry);
      toast('Saved ' + r.id + ' · ' + rs(r.entry.TotalAmount) + '.');
      drawForm({ Date: row.Date, VendorID: row.VendorID, WorkLocation: row.WorkLocation, BillNo: row.BillNo, BillDate: row.BillDate });
      if (canView()) loadList(); else drawMine();
    } catch (e) {
      b.disabled = false; b.innerHTML = icon('check') + 'Save bill';
      if (e.code === 'CONFIRM') return TM.confirmBox(e.message, () => save(f, true));
      err.textContent = e.message; err.hidden = false;
    }
  }

  function drawMine() {
    const c = $('#mMine'); if (!c) return;
    const rows = (M.meta && M.meta.mine) || [];
    c.innerHTML = '<h3 class="sec-title">' + icon('history') + 'Your recent bills<small>Saved bills cannot be changed. Ask an Admin if one is wrong.</small></h3>' +
      (rows.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Vehicle</th><th>Date</th><th>Vendor</th><th>Description</th><th class="num">Total</th></tr></thead><tbody>' +
        rows.slice(0, 30).map(r => '<tr><td class="key-cell">' + esc(r.VehicleNo) + '</td><td>' + esc(fmtDate(r.Date)) + '</td><td>' + esc(r.VendorName) + '</td><td>' + esc(r.Description) + '</td><td class="num"><b>' + rs(r.TotalAmount) + '</b></td></tr>').join('') +
        '</tbody></table></div>' : '<div class="empty" style="padding:24px">' + icon('wrench') + '<p>No bills entered yet.</p></div>');
    TM.labelCells(c);
  }

  // ------------------------------------------------------------ list
  function drawListShell() {
    const st = M.list, c = $('#mListCard');
    c.innerHTML = '<div class="toolbar">' +
      '<label class="search input-icon"><span data-icon="search"></span><input class="input" id="mq" placeholder="Search description, bill no, vendor" value="' + esc(st.q) + '"></label>' +
      '<input class="input month" type="month" id="mMonthF" value="' + esc(st.month) + '" title="Month (clear it for all months)">' +
      '<select id="mVeh"><option value="">All bills</option><option value="' + ALL + '"' + (st.vehicle === ALL ? ' selected' : '') + '>Common bills (All Vehicles)</option><option value="NONE"' + (st.vehicle === 'NONE' ? ' selected' : '') + '>Vehicles not in the master</option>' +
        vehicles().slice().sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo)).map(v => '<option value="' + esc(v.VehicleID) + '"' + (st.vehicle === v.VehicleID ? ' selected' : '') + '>' + esc(v.VehicleNo) + '</option>').join('') + '</select>' +
      '<select id="mVen"><option value="">All vendors</option>' + vendorOptions(st.vendor, true) + '</select>' +
      '<select id="mLoc" class="input" style="width:auto"><option value="">Any place</option>' + ['Internal', 'External', 'Showroom'].map(w => '<option' + (st.location === w ? ' selected' : '') + '>' + w + '</option>').join('') + '</select>' +
      '<span class="grow"></span>' + (isAdmin() ? '<a class="btn" href="#/upload/Maintenance">' + icon('upload') + 'Upload old bills</a>' : '') + (isSuper() ? '<button class="btn" id="mXl">' + icon('download') + 'Excel</button>' : '') + '</div><div id="mBody"><div class="loading">' + icon('loader') + 'Loading bills...</div></div>';
    TM.hydrate(c);
    let tmr;
    $('#mq').oninput = e => { clearTimeout(tmr); tmr = setTimeout(() => { st.q = e.target.value; st.page = 1; loadList(); }, 350); };
    $('#mMonthF').onchange = e => { st.month = e.target.value; st.page = 1; loadList(); };
    $('#mVeh').onchange = e => { st.vehicle = e.target.value; st.page = 1; loadList(); };
    $('#mVen').onchange = e => { st.vendor = e.target.value; st.page = 1; loadList(); };
    $('#mLoc').onchange = e => { st.location = e.target.value; st.page = 1; loadList(); };
    if ($('#mXl')) $('#mXl').onclick = download;
    TM.searchSelect($('#mVeh'), 'Search vehicle'); TM.searchSelect($('#mVen'), 'Search vendor');
    loadList();
  }
  function query(extra) {
    const st = M.list, p = new URLSearchParams();
    if (st.month) { p.set('from', st.month + '-01'); p.set('to', TM.monthEnd(st.month)); }
    if (st.vehicle) p.set('vehicle', st.vehicle);
    if (st.vendor) p.set('vendor', st.vendor);
    if (st.location) p.set('location', st.location);
    if (st.q.trim()) p.set('q', st.q.trim());
    Object.entries(extra || {}).forEach(([k, v]) => p.set(k, v));
    return p.toString();
  }
  let seqNo = 0;
  async function loadList() {
    const st = M.list, box = $('#mBody'); if (!box) return;
    const seq = ++seqNo;
    try {
      const r = await api('/api/maint/list?' + query({ page: st.page, per: 10 }));
      if (seq !== seqNo || !$('#mBody')) return;
      st.page = r.page;
      const vcell = x => x.VehicleID === ALL ? '<span class="pill warn">All vehicles</span>' : '<b>' + esc(x.VehicleNo || '-') + '</b>' + (!x.VehicleID ? ' <span class="chip muted-chip" title="Vehicle number as typed in the old app; not in the Vehicle master">not in master</span>' : '');
      const head = '<tr><th>Date</th><th>Vehicle</th><th>Vendor</th><th>Bill no</th><th>Description</th><th class="num">Spare</th><th class="num">Labour</th><th class="num">Total</th><th>Bill ID</th></tr>';
      const body = r.rows.map(x => '<tr class="' + (isAdmin() ? 'click' : '') + '" data-id="' + esc(x.MaintID) + '"><td class="key-cell">' + esc(fmtDate(x.Date)) + '</td><td>' + vcell(x) + '</td><td>' + esc(x.VendorName || '-') + (x.WorkLocation && x.WorkLocation !== 'Internal' ? '<br><small class="muted">' + esc(x.WorkLocation) + '</small>' : '') + '</td>' +
        '<td>' + esc(x.BillNo || '-') + '</td><td>' + esc(x.Description) + (x.Remarks ? '<br><small class="muted">' + esc(x.Remarks) + '</small>' : '') + '</td><td class="num">' + rs(x.SpareAmount || null) + '</td><td class="num">' + rs(x.LabourAmount || null) + '</td><td class="num"><b>' + rs(x.TotalAmount) + '</b></td>' +
        '<td class="id-cell">' + (/^bill\/./.test(x.BillFile || '') ? '<button type="button" class="btn btn-sm" data-open="' + esc(x.BillFile) + '" title="Open the bill photo">' + icon('file') + '</button> ' : '') + esc(x.MaintID) + (x.Source === 'AppSheet' ? '<br><small>old app</small>' : x.Source === 'Excel' ? '<br><small>Excel</small>' : '') + '</td></tr>').join('');
      box.innerHTML = '<div class="sum-bar"><span><b>' + fmtNum(r.total) + '</b> bill' + (r.total === 1 ? '' : 's') + '</span><span>Spare <b>' + rs(r.spare) + '</b></span><span>Labour <b>' + rs(r.labour) + '</b></span><span>Total <b>' + rs(r.amount) + '</b></span><span class="muted">' + (st.month ? TM.monthName(st.month) : 'All months') + ' · ' + fmtNum(r.allRows) + ' bills in the sheet</span></div>' +
        (r.rows.length ? '<div class="table-wrap"><table class="grid cards"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' + TM.pager(r.page, r.pages, r.total, r.total)
          : '<div class="empty">' + icon('wrench') + '<p>No bills match these filters.</p></div>');
      TM.labelCells(box);
      box.querySelectorAll('[data-page]').forEach(b => b.onclick = () => { st.page = Number(b.dataset.page); loadList(); });
      box.querySelectorAll('[data-open]').forEach(b => b.onclick = e => { e.stopPropagation(); TM.openFile(b.dataset.open); });
      if (isAdmin()) box.querySelectorAll('tbody tr[data-id]').forEach(tr => tr.onclick = () => { const x = r.rows.find(y => y.MaintID === tr.dataset.id); if (x) edit(x); });
    } catch (e) { if (seq === seqNo && $('#mBody')) box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
  async function download() {
    const b = $('#mXl'); b.disabled = true;
    try {
      const [X, r] = await Promise.all([loadXlsx(), api('/api/maint/list?' + query({ all: 1 }))]);
      const head = ['Bill ID', 'Date', 'Vehicle', 'Work done at', 'Vendor', 'Bill no', 'Bill date', 'Description', 'Spare', 'Labour', 'Total', 'Odometer km', 'Remarks', 'Source', 'Entered by', 'Entered at'];
      TM.xlFile(X, 'Maintenance', head, r.rows.map(x => [x.MaintID, fmtDate(x.Date), x.VehicleNo, x.WorkLocation, x.VendorName, x.BillNo, x.BillDate ? fmtDate(x.BillDate) : '', x.Description, x.SpareAmount, x.LabourAmount, x.TotalAmount, x.OdometerKM, x.Remarks, x.Source === 'AppSheet' ? 'Old app' : x.Source || 'App', x.CreatedBy, x.CreatedAt]),
        'Maintenance ' + (M.list.month || 'all') + ' ' + todayIso() + '.xlsx');
    } catch (e) { toast(e.message, true); }
    finally { b.disabled = false; }
  }

  function edit(x) {
    const d = TM.drawer('Bill · ' + x.MaintID + (x.Source === 'AppSheet' ? ' · old app' : ''), (x.VehicleNo || '-') + ' · ' + fmtDate(x.Date));
    d.form.innerHTML = '<div class="grid-2 tight">' + fields(x, true) + '</div><div id="eFile"></div>' +
      '<div class="audit"><span>Entered by ' + esc(x.CreatedBy || '-') + (x.CreatedAt ? ' on ' + esc(x.CreatedAt) : '') + '</span>' + (x.UpdatedAt ? '<span>Last changed by ' + esc(x.UpdatedBy) + ' on ' + esc(x.UpdatedAt) + '</span>' : '') +
      (x.BillFile && !/^bill\/./.test(x.BillFile) ? '<span>Old app file: ' + esc(x.BillFile) + ' (stays in AppSheet)</span>' : '') + '</div><div class="form-error" id="eErr" hidden></div>';
    d.foot.innerHTML = '<button class="btn btn-ghost btn-danger" type="button" id="eDel">' + icon('x') + 'Delete</button><span class="grow"></span><button class="btn" type="button" id="eCancel">Cancel</button><button class="btn btn-primary" type="button" id="eSave">' + icon('check') + 'Save</button>';
    const f = d.form;
    wire(f);
    const ef = TM.fileField('bill', { key: /^bill\/./.test(x.BillFile || '') ? x.BillFile : '', name: 'Bill photo' }, 'Bill photo'); $('#eFile').appendChild(ef.el);
    $('#eCancel').onclick = d.close;
    const go = async confirm => {
      const err = $('#eErr'); err.hidden = true;
      const row = Object.assign(rowOf(f), { MaintID: x.MaintID }); if (ef.get().changed) row.BillFile = ef.get().key;
      try { await api('/api/maint/save', { row, confirm }); d.close(); toast('Saved ' + x.MaintID + '.'); loadList(); }
      catch (e) { if (e.code === 'CONFIRM') return TM.confirmBox(e.message, () => go(true)); err.textContent = e.message; err.hidden = false; }
    };
    $('#eSave').onclick = () => go(false);
    $('#eDel').onclick = () => dialog('<h3>' + icon('alert') + 'Delete bill ' + esc(x.MaintID) + '?</h3><p>' + esc(x.VehicleNo) + ', ' + esc(fmtDate(x.Date)) + ', ' + esc(x.VendorName) + ', ' + rs(x.TotalAmount) + '. The row is removed from the Google Sheet and cannot be brought back from the app.</p>' +
      '<div class="actions"><button class="btn" data-dclose>Keep it</button><button class="btn btn-primary" id="doDel">Delete bill</button></div>', (dd, close) => {
      dd.querySelector('#doDel').onclick = async () => {
        try { await api('/api/maint/delete', { id: x.MaintID }); close(); d.close(); toast('Deleted ' + x.MaintID + '.'); loadList(); }
        catch (e) { close(); toast(e.message, true); }
      };
    });
  }

  // ------------------------------------------------------------ cost summary
  function renderSummary() {
    setTitle('Maintenance cost', 'Reports');
    $('#content').innerHTML = tabs('summary') + '<div class="card"><div class="toolbar"><label class="field-inline"><span>Month</span><input class="input month" type="month" id="sMonth" value="' + esc(M.sMonth) + '" max="' + todayIso().slice(0, 7) + '"></label>' +
      '<label class="field-inline"><input type="checkbox" id="sYear"' + (M.sYear ? ' checked' : '') + '><span>Whole year</span></label><span class="grow"></span>' +
      '<button class="btn" id="rPrint">' + icon('file') + 'Print</button>' + (isSuper() ? '<button class="btn" id="rXl">' + icon('download') + 'Excel</button>' : '') + '</div><div id="rBody"><div class="loading">' + icon('loader') + 'Loading...</div></div></div>';
    wireTabs();
    $('#sMonth').onchange = e => { if (e.target.value) { M.sMonth = e.target.value; loadSummary(); } };
    $('#sYear').onchange = e => { M.sYear = e.target.checked; loadSummary(); };
    $('#rPrint').onclick = () => window.print();
    loadSummary();
  }
  async function loadSummary() {
    const box = $('#rBody');
    try {
      const period = M.sYear ? M.sMonth.slice(0, 4) : M.sMonth;
      const r = await api('/api/maint/summary?month=' + period);
      const label = M.sYear ? 'Year ' + period : TM.monthName(period);
      const all = r.rows.concat(r.common ? [r.common] : [], r.others);
      const tot = all.reduce((a, x) => { a.bills += x.bills; a.spare += x.spare; a.labour += x.labour; a.total += x.total; return a; }, { bills: 0, spare: 0, labour: 0, total: 0 });
      const line = (x, name) => '<tr><td class="key-cell">' + name + '</td><td class="num">' + fmtNum(x.bills) + '</td><td class="num">' + rs(x.spare) + '</td><td class="num">' + rs(x.labour) + '</td><td class="num"><b>' + rs(x.total) + '</b></td><td class="num">' + (tot.total ? Math.round(x.total / tot.total * 1000) / 10 + '%' : '-') + '</td></tr>';
      let last = '';
      const body = r.rows.map(x => { const g = x.VehicleType !== last ? '<tr class="group"><td colspan="6">' + esc(x.VehicleType) + '</td></tr>' : ''; last = x.VehicleType; return g + line(x, esc(x.VehicleNo)); }).join('') +
        (r.common ? '<tr class="group"><td colspan="6">Common bills (split decided later)</td></tr>' + line(r.common, 'ALL VEHICLES') : '') +
        (r.others.length ? '<tr class="group"><td colspan="6">Vehicles not in the Vehicle master (old app)</td></tr>' + r.others.map(x => line(x, esc(x.VehicleNo))).join('') : '');
      box.innerHTML = '<div class="print-title"><h2>Maintenance cost · ' + esc(label) + '</h2></div>' +
        '<div class="sum-bar"><span><b>' + fmtNum(tot.bills) + '</b> bills</span><span>Spare <b>' + rs(r2(tot.spare)) + '</b></span><span>Labour <b>' + rs(r2(tot.labour)) + '</b></span><span>Total <b>' + rs(r2(tot.total)) + '</b></span><span><b>' + r.rows.length + '</b> vehicles</span></div>' +
        (all.length ? '<div class="table-wrap"><table class="grid report"><thead><tr><th>Vehicle</th><th class="num">Bills</th><th class="num">Spare</th><th class="num">Labour</th><th class="num">Total</th><th class="num">Share</th></tr></thead><tbody>' + body +
          '<tr class="total"><td>Total</td><td class="num">' + fmtNum(tot.bills) + '</td><td class="num">' + rs(r2(tot.spare)) + '</td><td class="num">' + rs(r2(tot.labour)) + '</td><td class="num">' + rs(r2(tot.total)) + '</td><td></td></tr></tbody></table></div>' +
          (r.topVendors.length ? '<h3 class="sec-title" style="margin:22px 0 10px">Top vendors<small>' + esc(label) + '</small></h3><div class="table-wrap"><table class="grid report"><thead><tr><th>Vendor</th><th class="num">Bills</th><th class="num">Total</th></tr></thead><tbody>' +
            r.topVendors.map(v => '<tr><td>' + esc(v.name) + '</td><td class="num">' + fmtNum(v.bills) + '</td><td class="num">' + rs(v.total) + '</td></tr>').join('') + '</tbody></table></div>' : '')
          : '<div class="empty">' + icon('wrench') + '<p>No bills in ' + esc(label) + '.</p></div>') +
        '<p class="foot-note">Vehicles are sorted by cost within each type. <b>Common bills</b> are bills for all vehicles (or several, in the old app); they are shown apart until the split rule is decided.</p>';
      if ($('#rXl')) $('#rXl').onclick = async () => {
        try { const X = await loadXlsx(); TM.xlFile(X, 'Maintenance cost', ['Vehicle', 'Type', 'Bills', 'Spare', 'Labour', 'Total'],
          r.rows.map(x => [x.VehicleNo, x.VehicleType, x.bills, x.spare, x.labour, x.total]).concat(r.common ? [[ 'ALL VEHICLES', 'Common', r.common.bills, r.common.spare, r.common.labour, r.common.total ]] : [], r.others.map(x => [x.VehicleNo, 'Not in master', x.bills, x.spare, x.labour, x.total])),
          'Maintenance cost ' + period + '.xlsx'); }
        catch (e) { toast(e.message, true); }
      };
    } catch (e) { box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
})();
