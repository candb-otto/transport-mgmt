/* Fuel: fuel entry with automatic KMPL, fuel list, monthly KMPL per vehicle and bunk-wise rate comparison (Phase 3). */
(function () {
  'use strict';
  const TM = window.TM;
  const { api, S, $, esc, icon, toast, dialog, setTitle, fmtNum, fmtDate, todayIso, isAdmin, isSuper, canView, loadXlsx } = TM;

  const F = { meta: null, list: { month: todayIso().slice(0, 7), vehicle: '', bunk: '', payment: '', q: '', page: 1 }, kMonth: todayIso().slice(0, 7), bMonth: todayIso().slice(0, 7) };
  const canAdd = () => isAdmin() || (S.user.Screens || []).includes('Fuel');
  const vehicles = () => (S.data.Vehicles || []);
  const drivers = () => (S.data.Drivers || []);
  const bunks = () => (S.data.Bunks || []);
  const vehOf = id => vehicles().find(v => v.VehicleID === id);
  const drvOf = id => drivers().find(d => d.DriverID === id);
  const bunkOf = id => bunks().find(b => b.BunkID === id);
  const n = v => (v === '' || v === null || v === undefined) ? '-' : fmtNum(v);
  const rs = v => (v === '' || v === null || v === undefined) ? '-' : '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const r2 = x => Math.round(x * 100) / 100;

  TM.pages.fuel = function (view) {
    if (!canView() && !canAdd()) { location.hash = '#/home'; return; }
    if (view === 'kmpl' && canView()) return renderKmpl();
    if (view === 'bunks' && canView()) return renderBunks();
    renderFuel();
  };
  function tabs(on) {
    if (!canView()) return '';
    return '<div class="seg page-tabs">' + [['', 'Fuel entries', 'fuel'], ['kmpl', 'KMPL', 'chart'], ['bunks', 'Bunk rates', 'store']]
      .map(t => '<button type="button" data-go="' + t[0] + '" class="' + (on === t[0] ? 'on' : '') + '">' + icon(t[2]) + esc(t[1]) + '</button>').join('') + '</div>';
  }
  function wireTabs() { document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { location.hash = '#/fuel' + (b.dataset.go ? '/' + b.dataset.go : ''); }); }

  // ------------------------------------------------------------ entry page
  async function renderFuel() {
    setTitle('Fuel', 'Daily Entries');
    $('#content').innerHTML = tabs('') + '<div class="stack">' +
      (canAdd() ? '<div class="card card-pad" id="fuelFormCard"><div class="loading" style="padding:20px">' + icon('loader') + 'Loading...</div></div>' : '') +
      (canView() ? '<div class="card" id="fuelListCard"></div>' : '<div class="card card-pad" id="fuelMine"></div>') + '</div>';
    wireTabs();
    if (canView()) drawListShell();
    try {
      F.meta = await api('/api/fuel/meta');
      if (canAdd()) drawForm();
      if (!canView()) drawMine();
    } catch (e) { const c = $('#fuelFormCard') || $('#fuelMine'); if (c) c.innerHTML = '<div class="form-error">' + esc(e.message) + '</div>'; }
  }

  function vehicleOptions(sel, all) {
    const vs = vehicles().filter(v => all || v.Active !== 'No');
    return ['Bus', 'Car', 'Goods Vehicle', 'Two Wheeler', 'Other'].map(g => ({ g, list: vs.filter(v => v.VehicleType === g).sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo)) })).filter(x => x.list.length)
      .map(x => '<optgroup label="' + esc(x.g) + '">' + x.list.map(v => '<option value="' + esc(v.VehicleID) + '"' + (sel === v.VehicleID ? ' selected' : '') + '>' + esc(v.VehicleNo) + (v.MakeModel ? ' · ' + esc(v.MakeModel) : '') + '</option>').join('') + '</optgroup>').join('');
  }
  function driverOptions(sel, all) {
    return drivers().filter(d => all || d.Active !== 'No').sort((a, b) => a.DriverName.localeCompare(b.DriverName))
      .map(d => '<option value="' + esc(d.DriverID) + '"' + (sel === d.DriverID ? ' selected' : '') + '>' + esc(d.DriverName) + ' (' + esc(d.EmployeeID) + ')</option>').join('');
  }
  function bunkOptions(sel, all) {
    return bunks().filter(b => all || b.Active !== 'No').sort((a, b) => a.BunkName.localeCompare(b.BunkName))
      .map(b => '<option value="' + esc(b.BunkID) + '"' + (sel === b.BunkID ? ' selected' : '') + '>' + esc(b.BunkName) + (b.Location ? ' · ' + esc(b.Location) : '') + (b.CardFuelling === 'Yes' ? ' · card' : '') + '</option>').join('');
  }
  // The fields, shared by the new-entry form and the Admin's edit panel.
  function fields(k, edit) {
    return '<label class="field"><span>Date<i class="req">*</i></span><input class="input" type="date" name="Date" max="' + esc(F.meta.today) + '" value="' + esc(k.Date || F.meta.today) + '"></label>' +
      '<label class="field"><span>Vehicle<i class="req">*</i></span><select class="input" name="VehicleID"><option value="">Choose vehicle</option>' + vehicleOptions(k.VehicleID, edit) + '</select></label>' +
      '<label class="field"><span>Driver<i class="req">*</i></span><select class="input" name="DriverID">' + (edit && !k.DriverID ? '<option value="">' + esc(k.DriverName || '-') + '</option>' : '<option value="">Choose driver</option>') + driverOptions(k.DriverID, edit) + '</select></label>' +
      '<label class="field"><span>Fuel bunk<i class="req">*</i></span><select class="input" name="BunkID"><option value="">Choose bunk</option>' + bunkOptions(k.BunkID, edit) + '</select></label>' +
      '<label class="field"><span>Odometer km<i class="req">*</i></span><input class="input" type="number" inputmode="decimal" step="any" name="OdometerKM" value="' + esc(k.OdometerKM ?? '') + '"><small class="f-last">&nbsp;</small></label>' +
      '<label class="field"><span>Litres<i class="req">*</i></span><input class="input" type="number" inputmode="decimal" step="any" name="Litres" value="' + esc(k.Litres ?? '') + '"><small class="f-kmpl">&nbsp;</small></label>' +
      '<label class="field"><span>Rate per litre (₹)<i class="req">*</i></span><input class="input" type="number" inputmode="decimal" step="any" name="Rate" value="' + esc(k.Rate ?? '') + '"><small class="f-rate">&nbsp;</small></label>' +
      '<label class="field"><span>Amount (₹)</span><input class="input" name="Amount" readonly tabindex="-1" placeholder="Litres x rate"></label>' +
      '<label class="field"><span>Payment</span><select class="input" name="Payment"><option value="Paid"' + (k.Payment === 'Fuel card' ? '' : ' selected') + '>Paid at the bunk</option><option value="Fuel card"' + (k.Payment === 'Fuel card' ? ' selected' : '') + '>Fuel card (no payment now)</option></select></label>' +
      '<label class="field ' + (edit ? '' : 'span-2') + '"><span>Remarks</span><input class="input" name="Remarks" placeholder="Optional" value="' + esc(k.Remarks || '') + '"></label>';
  }
  // Hints: last filling, km since then and the KMPL it gives, the bunk's rate. editId = the entry being changed.
  function wire(f, editId) {
    TM.searchSelect(f.VehicleID, 'Search vehicle number or model');
    TM.searchSelect(f.DriverID, 'Search driver name or employee ID');
    TM.searchSelect(f.BunkID, 'Search bunk');
    const q = s => f.querySelector(s);
    const prevOf = id => { const l = F.meta.last[id]; return l && l.id !== editId ? l : null; };
    const calc = () => {
      const lit = Number(f.Litres.value), rate = Number(f.Rate.value), odo = Number(f.OdometerKM.value);
      f.Amount.value = f.Litres.value !== '' && f.Rate.value !== '' ? r2(lit * rate).toLocaleString('en-IN') : '';
      const id = f.VehicleID.value, l = prevOf(id), t = F.meta.trip[id];
      let h = !id ? '&nbsp;' : l ? 'Last filling ' + fmtNum(l.km) + ' km on ' + esc(fmtDate(l.d)) : 'No earlier filling in the app';
      if (id && t) h += '<br>Last trip end km ' + fmtNum(t.km) + ' (' + esc(fmtDate(t.d)) + ')';
      q('.f-last').innerHTML = h;
      let k = '&nbsp;';
      if (l && f.OdometerKM.value !== '' && lit > 0) {
        const run = r2(odo - l.km);
        k = run > 0 ? '<b>' + fmtNum(run) + ' km</b> since last filling · <b>' + r2(run / lit) + ' KMPL</b>' : '<span class="txt-bad">Odometer is not above the last filling</span>';
      }
      q('.f-kmpl').innerHTML = k;
      const b = bunkOf(f.BunkID.value), br = b && Number(b.RatePerLitre);
      q('.f-rate').innerHTML = br ? 'Bunk rate ₹' + br + (b.RateDate ? ' from ' + esc(fmtDate(b.RateDate)) : '') : '&nbsp;';
    };
    f.VehicleID.addEventListener('change', () => {
      const id = f.VehicleID.value, l = F.meta.last[id];
      if (!editId && !f.DriverID.value && F.meta.driver[id] && drvOf(F.meta.driver[id]) && drvOf(F.meta.driver[id]).Active !== 'No') { f.DriverID.value = F.meta.driver[id]; f.DriverID._ss.sync(); }
      if (!editId && !f.BunkID.value && l && l.bunk && bunkOf(l.bunk) && bunkOf(l.bunk).Active !== 'No') { f.BunkID.value = l.bunk; f.BunkID._ss.sync(); f.BunkID.dispatchEvent(new Event('change')); }
      calc();
    });
    f.BunkID.addEventListener('change', () => {
      const b = bunkOf(f.BunkID.value);
      if (b && !editId) { if (b.RatePerLitre !== '') f.Rate.value = b.RatePerLitre; f.Payment.value = b.CardFuelling === 'Yes' ? 'Fuel card' : 'Paid'; }
      calc();
    });
    ['OdometerKM', 'Litres', 'Rate'].forEach(k => f[k].addEventListener('input', calc));
    calc();
  }
  const rowOf = f => ({ Date: f.Date.value, VehicleID: f.VehicleID.value, DriverID: f.DriverID.value, BunkID: f.BunkID.value, OdometerKM: f.OdometerKM.value, Litres: f.Litres.value, Rate: f.Rate.value, Payment: f.Payment.value, Remarks: f.Remarks.value });

  function drawForm(keep) {
    const card = $('#fuelFormCard'); if (!card) return;
    const k = keep || {};
    card.innerHTML = '<h3 class="sec-title">' + icon('plus') + 'New fuel entry<small>KMPL is worked out from the vehicle\'s last filling</small></h3>' +
      '<form id="fuelForm" class="trip-form" novalidate autocomplete="off">' + fields(k, false) +
      '<div class="form-error span-all" id="fuelErr" hidden></div>' +
      '<div class="span-all trip-actions"><button class="btn btn-primary" type="submit" id="fuelSave">' + icon('check') + 'Save fuel entry</button><button class="btn btn-ghost" type="button" id="fuelClear">Clear</button></div></form>';
    const f = $('#fuelForm');
    wire(f, '');
    $('#fuelClear').onclick = () => drawForm({ Date: f.Date.value });
    f.onsubmit = ev => { ev.preventDefault(); save(f, false); };
    f.VehicleID.parentNode.querySelector('.ss-btn').focus();
  }
  async function save(f, confirm) {
    const err = $('#fuelErr'), b = $('#fuelSave');
    err.hidden = true;
    const row = rowOf(f);
    const miss = [['Date', 'date'], ['VehicleID', 'vehicle'], ['DriverID', 'driver'], ['BunkID', 'bunk'], ['OdometerKM', 'odometer'], ['Litres', 'litres'], ['Rate', 'rate']].filter(x => String(row[x[0]]).trim() === '').map(x => x[1]);
    if (miss.length) { err.textContent = 'Please fill in: ' + miss.join(', ') + '.'; err.hidden = false; return; }
    b.disabled = true; b.innerHTML = icon('loader', 'spin-i') + 'Saving...';
    try {
      const r = await api('/api/fuel/save', { row, confirm });
      const e = r.entry;
      F.meta.last[e.VehicleID] = { d: e.Date, km: Number(e.OdometerKM), id: e.FuelID, bunk: e.BunkID };
      F.meta.driver[e.VehicleID] = e.DriverID;
      F.meta.mine.unshift(e);
      toast('Saved ' + r.id + ' · ' + fmtNum(e.Litres) + ' L' + (e.KMPL !== '' ? ' · ' + e.KMPL + ' KMPL' : '') + '.');
      drawForm({ Date: row.Date });
      if (canView()) loadList(); else drawMine();
    } catch (e) {
      b.disabled = false; b.innerHTML = icon('check') + 'Save fuel entry';
      if (e.code === 'CONFIRM') return TM.confirmBox(e.message, () => save(f, true));
      err.textContent = e.message; err.hidden = false;
    }
  }

  function drawMine() {
    const c = $('#fuelMine'); if (!c) return;
    const rows = (F.meta && F.meta.mine) || [];
    c.innerHTML = '<h3 class="sec-title">' + icon('history') + 'Your recent entries<small>Saved entries cannot be changed. Ask an Admin if one is wrong.</small></h3>' +
      (rows.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Vehicle</th><th>Date</th><th>Bunk</th><th class="num">Odometer</th><th class="num">Litres</th><th class="num">Amount</th><th class="num">KMPL</th></tr></thead><tbody>' +
        rows.slice(0, 30).map(r => '<tr><td class="key-cell">' + esc(r.VehicleNo) + '</td><td>' + esc(fmtDate(r.Date)) + '</td><td>' + esc(r.BunkName) + '</td><td class="num">' + n(r.OdometerKM) + '</td><td class="num">' + n(r.Litres) + '</td><td class="num">' + rs(r.Amount) + '</td><td class="num"><b>' + n(r.KMPL) + '</b></td></tr>').join('') +
        '</tbody></table></div>' : '<div class="empty" style="padding:24px">' + icon('fuel') + '<p>No fuel entries yet.</p></div>');
    TM.labelCells(c);
  }

  // ------------------------------------------------------------ list (Manager and above)
  function drawListShell() {
    const st = F.list, c = $('#fuelListCard');
    c.innerHTML = '<div class="toolbar">' +
      '<label class="search input-icon"><span data-icon="search"></span><input class="input" id="fq" placeholder="Search vehicle, driver, bunk, ID" value="' + esc(st.q) + '"></label>' +
      '<input class="input month" type="month" id="fMonth" value="' + esc(st.month) + '" title="Month (clear it for all months)">' +
      '<select id="fVeh"><option value="">All vehicles</option>' + vehicles().slice().sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo)).map(v => '<option value="' + esc(v.VehicleID) + '"' + (st.vehicle === v.VehicleID ? ' selected' : '') + '>' + esc(v.VehicleNo) + '</option>').join('') + '</select>' +
      '<select id="fBunk"><option value="">All bunks</option>' + bunkOptions(st.bunk, true) + '</select>' +
      '<select id="fPay" class="input" style="width:auto"><option value="">Paid + card</option><option value="Paid"' + (st.payment === 'Paid' ? ' selected' : '') + '>Paid only</option><option value="Fuel card"' + (st.payment === 'Fuel card' ? ' selected' : '') + '>Fuel card only</option></select>' +
      '<span class="grow"></span>' + (isSuper() ? '<button class="btn" id="fXl">' + icon('download') + 'Excel</button>' : '') + '</div><div id="fBody"><div class="loading">' + icon('loader') + 'Loading fuel entries...</div></div>';
    TM.hydrate(c);
    let tmr;
    $('#fq').oninput = e => { clearTimeout(tmr); tmr = setTimeout(() => { st.q = e.target.value; st.page = 1; loadList(); }, 350); };
    $('#fMonth').onchange = e => { st.month = e.target.value; st.page = 1; loadList(); };
    $('#fVeh').onchange = e => { st.vehicle = e.target.value; st.page = 1; loadList(); };
    $('#fBunk').onchange = e => { st.bunk = e.target.value; st.page = 1; loadList(); };
    $('#fPay').onchange = e => { st.payment = e.target.value; st.page = 1; loadList(); };
    if ($('#fXl')) $('#fXl').onclick = download;
    TM.searchSelect($('#fVeh'), 'Search vehicle'); TM.searchSelect($('#fBunk'), 'Search bunk');
    loadList();
  }
  function query(extra) {
    const st = F.list, p = new URLSearchParams();
    if (st.month) { p.set('from', st.month + '-01'); p.set('to', TM.monthEnd(st.month)); }
    if (st.vehicle) p.set('vehicle', st.vehicle);
    if (st.bunk) p.set('bunk', st.bunk);
    if (st.payment) p.set('payment', st.payment);
    if (st.q.trim()) p.set('q', st.q.trim());
    Object.entries(extra || {}).forEach(([k, v]) => p.set(k, v));
    return p.toString();
  }
  let seqNo = 0;
  async function loadList() {
    const st = F.list, box = $('#fBody'); if (!box) return;
    const seq = ++seqNo;
    try {
      const r = await api('/api/fuel/list?' + query({ page: st.page, per: 10 }));
      if (seq !== seqNo || !$('#fBody')) return;
      st.page = r.page;
      const head = '<tr><th>Date</th><th>Vehicle</th><th>Driver</th><th>Bunk</th><th class="num">Odometer</th><th class="num">Litres</th><th class="num">Rate</th><th class="num">Amount</th><th class="num">Km</th><th class="num">KMPL</th><th>Fuel ID</th></tr>';
      const body = r.rows.map(x => '<tr class="' + (isAdmin() ? 'click' : '') + '" data-id="' + esc(x.FuelID) + '"><td class="key-cell">' + esc(fmtDate(x.Date)) + '</td><td><b>' + esc(x.VehicleNo) + '</b></td><td>' + esc(x.DriverName || '-') + '</td>' +
        '<td>' + esc(x.BunkName) + (x.Payment === 'Fuel card' ? ' <span class="chip muted-chip">card</span>' : '') + '</td><td class="num">' + n(x.OdometerKM) + '</td><td class="num">' + n(x.Litres) + '</td><td class="num">' + rs(x.Rate) + '</td><td class="num">' + rs(x.Amount) + '</td>' +
        '<td class="num">' + n(x.RunKM) + '</td><td class="num"><b>' + n(x.KMPL) + '</b></td><td class="id-cell">' + esc(x.FuelID) + '</td></tr>').join('');
      box.innerHTML = '<div class="sum-bar"><span><b>' + fmtNum(r.total) + '</b> filling' + (r.total === 1 ? '' : 's') + '</span><span><b>' + fmtNum(r.litres) + '</b> litres</span><span><b>' + rs(r.amount) + '</b></span><span class="muted">' + (st.month ? TM.monthName(st.month) : 'All months') + ' · ' + fmtNum(r.allRows) + ' entries in the sheet</span></div>' +
        (r.rows.length ? '<div class="table-wrap"><table class="grid cards"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' + TM.pager(r.page, r.pages, r.total, r.total)
          : '<div class="empty">' + icon('fuel') + '<p>No fuel entries match these filters.</p></div>');
      TM.labelCells(box);
      box.querySelectorAll('[data-page]').forEach(b => b.onclick = () => { st.page = Number(b.dataset.page); loadList(); });
      if (isAdmin()) box.querySelectorAll('tbody tr[data-id]').forEach(tr => tr.onclick = () => { const x = r.rows.find(y => y.FuelID === tr.dataset.id); if (x) edit(x); });
    } catch (e) { if (seq === seqNo && $('#fBody')) box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
  async function download() {
    const b = $('#fXl'); b.disabled = true;
    try {
      const [X, r] = await Promise.all([loadXlsx(), api('/api/fuel/list?' + query({ all: 1 }))]);
      const head = ['Fuel ID', 'Date', 'Vehicle', 'Driver', 'Bunk', 'Odometer km', 'Litres', 'Rate', 'Amount', 'Payment', 'Previous km', 'Km', 'KMPL', 'Remarks', 'Entered by', 'Entered at'];
      TM.xlFile(X, 'Fuel', head, r.rows.map(x => [x.FuelID, fmtDate(x.Date), x.VehicleNo, x.DriverName, x.BunkName, x.OdometerKM, x.Litres, x.Rate, x.Amount, x.Payment, x.PrevKM, x.RunKM, x.KMPL, x.Remarks, x.CreatedBy, x.CreatedAt]),
        'Fuel ' + (F.list.month || 'all') + ' ' + todayIso() + '.xlsx');
    } catch (e) { toast(e.message, true); }
    finally { b.disabled = false; }
  }

  // Admin: change or delete a saved entry.
  function edit(x) {
    const d = TM.drawer('Fuel · ' + x.FuelID, x.VehicleNo + ' · ' + fmtDate(x.Date));
    d.form.innerHTML = '<div class="grid-2 tight">' + fields(x, true) + '</div>' +
      '<div class="audit"><span>Entered by ' + esc(x.CreatedBy || '-') + (x.CreatedAt ? ' on ' + esc(x.CreatedAt) : '') + '</span>' + (x.UpdatedAt ? '<span>Last changed by ' + esc(x.UpdatedBy) + ' on ' + esc(x.UpdatedAt) + '</span>' : '') +
      '<span>KMPL of this vehicle\'s next filling is worked out again after a change or delete.</span></div><div class="form-error" id="eErr" hidden></div>';
    d.foot.innerHTML = '<button class="btn btn-ghost btn-danger" type="button" id="eDel">' + icon('x') + 'Delete</button><span class="grow"></span><button class="btn" type="button" id="eCancel">Cancel</button><button class="btn btn-primary" type="button" id="eSave">' + icon('check') + 'Save</button>';
    const f = d.form;
    wire(f, x.FuelID);
    $('#eCancel').onclick = d.close;
    const go = async confirm => {
      const err = $('#eErr'); err.hidden = true;
      try { await api('/api/fuel/save', { row: Object.assign(rowOf(f), { FuelID: x.FuelID }), confirm }); d.close(); toast('Saved ' + x.FuelID + '.'); refreshMeta(); loadList(); }
      catch (e) { if (e.code === 'CONFIRM') return TM.confirmBox(e.message, () => go(true)); err.textContent = e.message; err.hidden = false; }
    };
    $('#eSave').onclick = () => go(false);
    $('#eDel').onclick = () => dialog('<h3>' + icon('alert') + 'Delete ' + esc(x.FuelID) + '?</h3><p>' + esc(x.VehicleNo) + ', ' + esc(fmtDate(x.Date)) + ', ' + n(x.Litres) + ' litres at ' + esc(x.BunkName) + '. The row is removed from the Google Sheet and cannot be brought back from the app.</p>' +
      '<div class="actions"><button class="btn" data-dclose>Keep it</button><button class="btn btn-primary" id="doDel">Delete entry</button></div>', (dd, close) => {
      dd.querySelector('#doDel').onclick = async () => {
        try { await api('/api/fuel/delete', { id: x.FuelID }); close(); d.close(); toast('Deleted ' + x.FuelID + '.'); refreshMeta(); loadList(); }
        catch (e) { close(); toast(e.message, true); }
      };
    });
  }
  async function refreshMeta() { try { F.meta = await api('/api/fuel/meta'); } catch (e) { /* hints refresh on the next visit */ } }

  // ------------------------------------------------------------ KMPL report
  function reportShell(on, title, id, value) {
    setTitle(title, 'Reports');
    $('#content').innerHTML = tabs(on) + '<div class="card"><div class="toolbar"><label class="field-inline"><span>Month</span><input class="input month" type="month" id="' + id + '" value="' + esc(value) + '" max="' + todayIso().slice(0, 7) + '"></label><span class="grow"></span>' +
      '<button class="btn" id="rPrint">' + icon('file') + 'Print</button>' + (isSuper() ? '<button class="btn" id="rXl">' + icon('download') + 'Excel</button>' : '') + '</div><div id="rBody"><div class="loading">' + icon('loader') + 'Loading...</div></div></div>';
    wireTabs();
    $('#rPrint').onclick = () => window.print();
  }
  function renderKmpl() {
    reportShell('kmpl', 'KMPL', 'kMonth', F.kMonth);
    $('#kMonth').onchange = e => { if (e.target.value) { F.kMonth = e.target.value; loadKmpl(); } };
    loadKmpl();
  }
  async function loadKmpl() {
    const box = $('#rBody');
    try {
      const r = await api('/api/fuel/kmpl?month=' + F.kMonth);
      const used = r.rows.filter(x => x.fills);
      const tot = used.reduce((a, x) => { a.fills += x.fills; a.litres += x.litres; a.amount += x.amount; a.card += x.card; return a; }, { fills: 0, litres: 0, amount: 0, card: 0 });
      const change = x => { if (x.kmpl === null || x.prev === null || x.kmpl === undefined) return '-'; const c = r2(x.kmpl - x.prev); return c === 0 ? '0' : '<span class="' + (c > 0 ? 'txt-good' : 'txt-bad') + '">' + (c > 0 ? '▲ +' : '▼ ') + c + '</span>'; };
      let last = '';
      const body = r.rows.map(x => {
        const grp = x.VehicleType !== last ? '<tr class="group"><td colspan="10">' + esc(x.VehicleType) + '</td></tr>' : ''; last = x.VehicleType;
        if (!x.fills) return grp + '<tr class="idle"><td class="key-cell">' + esc(x.VehicleNo) + '</td><td class="num">0</td><td colspan="7"></td><td><span class="pill muted">No filling</span></td></tr>';
        return grp + '<tr><td class="key-cell">' + esc(x.VehicleNo) + '</td><td class="num">' + x.fills + '</td><td class="num">' + fmtNum(x.litres) + '</td><td class="num">' + rs(x.amount) + '</td><td class="num">' + (x.card ? fmtNum(x.card) : '-') + '</td>' +
          '<td class="num">' + (x.km ? fmtNum(x.km) : '-') + '</td><td class="num"><b>' + n(x.kmpl) + '</b></td><td class="num">' + n(x.prev) + '</td><td class="num">' + change(x) + '</td><td class="num muted">' + (x.low !== null && x.low !== undefined ? x.low + ' - ' + x.high : '') + '</td></tr>';
      }).join('');
      box.innerHTML = '<div class="print-title"><h2>KMPL · ' + esc(TM.monthName(r.month)) + '</h2></div>' +
        '<div class="sum-bar"><span><b>' + used.length + '</b> vehicles filled</span><span><b>' + fmtNum(tot.fills) + '</b> fillings</span><span><b>' + fmtNum(r2(tot.litres)) + '</b> litres</span><span><b>' + rs(r2(tot.amount)) + '</b></span>' + (tot.card ? '<span><b>' + fmtNum(r2(tot.card)) + '</b> litres on fuel card</span>' : '') + '</div>' +
        '<div class="table-wrap"><table class="grid report"><thead><tr><th>Vehicle</th><th class="num">Fillings</th><th class="num">Litres</th><th class="num">Amount</th><th class="num">Card litres</th><th class="num">Km</th><th class="num">KMPL</th><th class="num">' + esc(TM.monthName(r.prevMonth)) + '</th><th class="num">Change</th><th class="num">Lowest - highest</th></tr></thead><tbody>' + body +
        '<tr class="total"><td>Total</td><td class="num">' + fmtNum(tot.fills) + '</td><td class="num">' + fmtNum(r2(tot.litres)) + '</td><td class="num">' + rs(r2(tot.amount)) + '</td><td class="num">' + fmtNum(r2(tot.card)) + '</td><td colspan="5"></td></tr></tbody></table></div>' +
        '<p class="foot-note"><b>KMPL</b> = km since the previous filling / litres of the filling, added up for the month (total km / total litres of the fillings that have a previous filling). ' +
        'A vehicle\'s first filling in the app has no km yet. <b>Lowest - highest</b> = the single fillings\' KMPL; a very low or high one usually points to a mistyped odometer or a missed filling.</p>';
      if ($('#rXl')) $('#rXl').onclick = async () => {
        try { const X = await loadXlsx(); TM.xlFile(X, 'KMPL', ['Vehicle', 'Type', 'Fillings', 'Litres', 'Amount', 'Card litres', 'Km', 'KMPL', 'KMPL ' + r.prevMonth, 'Lowest', 'Highest'],
          r.rows.map(x => [x.VehicleNo, x.VehicleType, x.fills, x.litres ?? '', x.amount ?? '', x.card ?? '', x.km ?? '', x.kmpl ?? '', x.prev ?? '', x.low ?? '', x.high ?? '']), 'KMPL ' + r.month + '.xlsx'); }
        catch (e) { toast(e.message, true); }
      };
    } catch (e) { box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }

  // ------------------------------------------------------------ bunk rates
  function renderBunks() {
    reportShell('bunks', 'Bunk rates', 'bMonth', F.bMonth);
    $('#bMonth').onchange = e => { if (e.target.value) { F.bMonth = e.target.value; loadBunks(); } };
    loadBunks();
  }
  async function loadBunks() {
    const box = $('#rBody');
    try {
      const r = await api('/api/fuel/bunks?month=' + F.bMonth);
      const used = r.rows.filter(x => x.fills && x.avg !== null);
      const best = used.length > 1 ? Math.min(...used.map(x => x.avg)) : null;
      const tot = r.rows.reduce((a, x) => { a.fills += x.fills; a.litres += x.litres; a.amount += x.amount; return a; }, { fills: 0, litres: 0, amount: 0 });
      const body = r.rows.map(x => '<tr class="' + (x.fills ? '' : 'idle') + '"><td class="key-cell">' + esc(x.BunkName) + (x.Location ? '<br><small class="muted">' + esc(x.Location) + '</small>' : '') + '</td><td>' + (x.CardFuelling === 'Yes' ? '<span class="pill muted">Card</span>' : '') + '</td>' +
        '<td class="num">' + rs(x.masterRate) + (x.RateDate ? '<br><small class="muted">' + esc(fmtDate(x.RateDate)) + '</small>' : '') + '</td><td class="num">' + fmtNum(x.fills) + '</td><td class="num">' + fmtNum(x.vehicles) + '</td><td class="num">' + fmtNum(x.litres) + '</td><td class="num">' + rs(x.amount) + '</td>' +
        '<td class="num"><b>' + rs(x.avg) + '</b>' + (best !== null && x.avg === best ? ' <span class="pill good">Lowest</span>' : '') + '</td><td class="num">' + rs(x.low) + '</td><td class="num">' + rs(x.high) + '</td><td class="num">' + (x.card ? fmtNum(x.card) : '-') + '</td></tr>').join('');
      box.innerHTML = '<div class="print-title"><h2>Bunk-wise rate comparison · ' + esc(TM.monthName(r.month)) + '</h2></div>' +
        '<div class="sum-bar"><span><b>' + used.length + '</b> bunks used</span><span><b>' + fmtNum(tot.fills) + '</b> fillings</span><span><b>' + fmtNum(r2(tot.litres)) + '</b> litres</span><span><b>' + rs(r2(tot.amount)) + '</b></span>' + (tot.litres ? '<span>Average <b>' + rs(r2(tot.amount / tot.litres)) + '</b> / litre</span>' : '') + '</div>' +
        (r.rows.length ? '<div class="table-wrap"><table class="grid report"><thead><tr><th>Bunk</th><th></th><th class="num">Rate in master</th><th class="num">Fillings</th><th class="num">Vehicles</th><th class="num">Litres</th><th class="num">Amount</th><th class="num">Average rate</th><th class="num">Lowest</th><th class="num">Highest</th><th class="num">Card litres</th></tr></thead><tbody>' + body + '</tbody></table></div>'
          : '<div class="empty">' + icon('fuel') + '<p>No bunks yet. Add them in Masters > Fuel Bunks.</p></div>') +
        '<p class="foot-note"><b>Average rate</b> = amount / litres of the month\'s fillings at that bunk. <b>Rate in master</b> = the current rate in Fuel Bunks, which is filled in on new entries.</p>';
      if ($('#rXl')) $('#rXl').onclick = async () => {
        try { const X = await loadXlsx(); TM.xlFile(X, 'Bunk rates', ['Bunk', 'Location', 'Card fuelling', 'Rate in master', 'Fillings', 'Vehicles', 'Litres', 'Amount', 'Average rate', 'Lowest', 'Highest', 'Card litres'],
          r.rows.map(x => [x.BunkName, x.Location, x.CardFuelling, x.masterRate ?? '', x.fills, x.vehicles, x.litres, x.amount, x.avg ?? '', x.low ?? '', x.high ?? '', x.card]), 'Bunk rates ' + r.month + '.xlsx'); }
        catch (e) { toast(e.message, true); }
      };
    } catch (e) { box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
})();
