/* Trips: daily trip entry, trip list, running km and missed km (Phase 2). */
(function () {
  'use strict';
  const TM = window.TM;
  const { api, S, $, esc, icon, toast, dialog, setTitle, fmtNum, fmtDate, todayIso, isAdmin, isSuper, canView, loadXlsx } = TM;

  const T = { meta: null, list: { month: todayIso().slice(0, 7), vehicle: '', driver: '', q: '', page: 1 }, runMonth: todayIso().slice(0, 7), missMonth: todayIso().slice(0, 7) };
  const canAdd = () => isAdmin() || (S.user.Screens || []).includes('Trips');
  const vehicles = () => (S.data.Vehicles || []);
  const drivers = () => (S.data.Drivers || []);
  const vehOf = id => vehicles().find(v => v.VehicleID === id);
  const drvOf = id => drivers().find(d => d.DriverID === id);
  const km = v => (v === '' || v === null || v === undefined) ? '-' : fmtNum(v);
  const monthName = m => { const [y, mo] = String(m).split('-'); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(mo) - 1] + ' ' + y; };
  const monthEnd = m => { const [y, mo] = m.split('-').map(Number); return m + '-' + String(new Date(Date.UTC(y, mo, 0)).getUTCDate()).padStart(2, '0'); };

  TM.pages.trips = function (view) {
    if (!canView() && !canAdd()) { location.hash = '#/home'; return; }
    if (view === 'running' && canView()) return renderRunning();
    if (view === 'missed' && canView()) return renderMissed();
    renderTrips();
  };

  function tabs(on) {
    if (!canView()) return '';
    return '<div class="seg page-tabs">' + [['', 'Trip entries', 'route'], ['running', 'Running km', 'chart'], ['missed', 'Missed km', 'alert']]
      .map(t => '<button type="button" data-go="' + t[0] + '" class="' + (on === t[0] ? 'on' : '') + '">' + icon(t[2]) + esc(t[1]) + '</button>').join('') + '</div>';
  }
  function wireTabs() { document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { location.hash = '#/trips' + (b.dataset.go ? '/' + b.dataset.go : ''); }); }

  // ------------------------------------------------------------ entries page
  async function renderTrips() {
    setTitle('Trips', 'Daily Entries');
    $('#content').innerHTML = tabs('') + '<div class="stack">' +
      (canAdd() ? '<div class="card card-pad" id="tripFormCard"><div class="loading" style="padding:20px">' + icon('loader') + 'Loading...</div></div>' : '') +
      (canView() ? '<div class="card" id="tripListCard"></div>' : '<div class="card card-pad" id="mineCard"></div>') + '</div>';
    wireTabs();
    if (canView()) drawListShell();
    try {
      if (canAdd() || !canView()) T.meta = await api('/api/trips/meta');
      if (canAdd()) drawForm();
      if (!canView()) drawMine();
    } catch (e) { const c = $('#tripFormCard') || $('#mineCard'); if (c) c.innerHTML = '<div class="form-error">' + esc(e.message) + '</div>'; }
  }

  // The new-trip form. Start km comes from the vehicle's last end km (or its opening km) and can be changed.
  function drawForm(keep) {
    const card = $('#tripFormCard'); if (!card) return;
    const m = T.meta, k = keep || {};
    const vs = vehicles().filter(v => v.Active !== 'No');
    const groups = ['Bus', 'Car', 'Goods Vehicle', 'Two Wheeler', 'Other'].map(g => ({ g, list: vs.filter(v => v.VehicleType === g).sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo)) })).filter(x => x.list.length);
    const ds = drivers().filter(d => d.Active !== 'No').sort((a, b) => a.DriverName.localeCompare(b.DriverName));
    card.innerHTML = '<h3 class="sec-title">' + icon('plus') + 'New trip<small>Start km is filled from the vehicle\'s last trip</small></h3>' +
      '<form id="tripForm" class="trip-form" novalidate autocomplete="off">' +
      '<label class="field"><span>Date<i class="req">*</i></span><input class="input" type="date" name="Date" max="' + m.today + '" value="' + esc(k.Date || m.today) + '"></label>' +
      '<label class="field"><span>Vehicle<i class="req">*</i></span><select class="input" name="VehicleID"><option value="">Choose vehicle</option>' +
        groups.map(x => '<optgroup label="' + esc(x.g) + '">' + x.list.map(v => '<option value="' + esc(v.VehicleID) + '"' + (k.VehicleID === v.VehicleID ? ' selected' : '') + '>' + esc(v.VehicleNo) + (v.MakeModel ? ' · ' + esc(v.MakeModel) : '') + '</option>').join('') + '</optgroup>').join('') + '</select></label>' +
      '<label class="field"><span>Driver<i class="req">*</i></span><select class="input" name="DriverID"><option value="">Choose driver</option>' +
        ds.map(d => '<option value="' + esc(d.DriverID) + '"' + (k.DriverID === d.DriverID ? ' selected' : '') + '>' + esc(d.DriverName) + ' (' + esc(d.EmployeeID) + ')</option>').join('') + '</select></label>' +
      '<label class="field span-2"><span>Route (from - to)<i class="req">*</i></span><input class="input" name="Route" list="routeList" placeholder="e.g. PUDHUPATTU TO OTTO" style="text-transform:uppercase"><datalist id="routeList"></datalist></label>' +
      '<label class="field"><span>Start km<i class="req">*</i></span><input class="input" type="number" inputmode="decimal" step="any" name="StartKM"><small id="lastHint">&nbsp;</small></label>' +
      '<label class="field"><span>End km<i class="req">*</i></span><input class="input" type="number" inputmode="decimal" step="any" name="EndKM"><small id="runHint">&nbsp;</small></label>' +
      '<label class="field" id="paxField" hidden><span>Passengers (head count)<i class="req">*</i></span><input class="input" type="number" inputmode="numeric" step="1" min="0" name="Passengers"></label>' +
      '<label class="field span-2"><span>Remarks</span><input class="input" name="Remarks" placeholder="Optional"></label>' +
      '<div class="form-error span-all" id="tripErr" hidden></div>' +
      '<div class="span-all trip-actions"><button class="btn btn-primary" type="submit" id="tripSave">' + icon('check') + 'Save trip</button><button class="btn btn-ghost" type="button" id="tripClear">Clear</button></div></form>';
    const f = $('#tripForm');
    TM.searchSelect(f.VehicleID, 'Search vehicle number or model');
    TM.searchSelect(f.DriverID, 'Search driver name or employee ID');
    const onVehicle = (setStart) => {
      const id = f.VehicleID.value, v = vehOf(id), last = m.last[id];
      $('#paxField').hidden = !v || v.VehicleType !== 'Bus';
      const own = (m.routes[id] || []), all = m.allRoutes.filter(r => !own.includes(r));
      $('#routeList').innerHTML = own.concat(all).map(r => '<option value="' + esc(r) + '">').join('');
      if (setStart) f.StartKM.value = last ? last.km : '';
      if (setStart && !f.DriverID.value && m.driver[id] && drvOf(m.driver[id]) && drvOf(m.driver[id]).Active !== 'No') { f.DriverID.value = m.driver[id]; f.DriverID._ss.sync(); }
      $('#lastHint').innerHTML = !id ? '&nbsp;' : last ? (last.from === 'opening' ? 'Opening km of this vehicle: ' + fmtNum(last.km) : 'Last end km ' + fmtNum(last.km) + ' on ' + esc(fmtDate(last.d))) : 'No trip yet and no opening km: type the odometer reading';
      onKm();
    };
    const onKm = () => {
      const s = Number(f.StartKM.value), e = Number(f.EndKM.value), last = m.last[f.VehicleID.value];
      let h = '&nbsp;';
      if (f.StartKM.value !== '' && f.EndKM.value !== '') h = e > s ? '<b>' + fmtNum(Math.round((e - s) * 100) / 100) + ' km</b> this trip' : '<span class="txt-bad">End km must be more than start km</span>';
      $('#runHint').innerHTML = h;
      const gapNote = (f.StartKM.value !== '' && last && s > last.km) ? ' · <span class="txt-warn">' + fmtNum(Math.round((s - last.km) * 100) / 100) + ' km gap will be logged as missed km</span>' : '';
      const base = $('#lastHint').innerHTML.split(' · <span')[0];
      $('#lastHint').innerHTML = base + gapNote;
    };
    f.VehicleID.onchange = () => onVehicle(true);
    f.StartKM.oninput = onKm; f.EndKM.oninput = onKm;
    f.Route.oninput = () => { f.Route.value = f.Route.value.toUpperCase(); };
    $('#tripClear').onclick = () => drawForm({ Date: f.Date.value });
    f.onsubmit = ev => { ev.preventDefault(); saveTrip(f, false); };
    if (k.VehicleID) onVehicle(true);
    if (k.VehicleID) f.Route.focus(); else f.VehicleID._ss && f.VehicleID.parentNode.querySelector('.ss-btn').focus();
  }

  async function saveTrip(f, confirm) {
    const err = $('#tripErr'), b = $('#tripSave');
    err.hidden = true;
    const row = { Date: f.Date.value, VehicleID: f.VehicleID.value, DriverID: f.DriverID.value, Route: f.Route.value, StartKM: f.StartKM.value, EndKM: f.EndKM.value, Passengers: $('#paxField').hidden ? '' : f.Passengers.value, Remarks: f.Remarks.value };
    const miss = [['Date', 'date'], ['VehicleID', 'vehicle'], ['DriverID', 'driver'], ['Route', 'route'], ['StartKM', 'start km'], ['EndKM', 'end km']].concat($('#paxField').hidden ? [] : [['Passengers', 'passengers (head count)']]).filter(x => String(row[x[0]]).trim() === '').map(x => x[1]);
    if (miss.length) { err.textContent = 'Please fill in: ' + miss.join(', ') + '.'; err.hidden = false; return; }
    b.disabled = true; b.innerHTML = icon('loader', 'spin-i') + 'Saving...';
    try {
      const r = await api('/api/trips/save', { row, confirm });
      T.meta.last[row.VehicleID] = { d: r.last.d, km: r.last.km, from: 'trip' };
      const rt = r.trip.Route; T.meta.routes[row.VehicleID] = [rt].concat((T.meta.routes[row.VehicleID] || []).filter(x => x !== rt));
      T.meta.driver[row.VehicleID] = row.DriverID;
      T.meta.mine.unshift(r.trip);
      toast('Saved ' + r.id + ' · ' + fmtNum(r.trip.RunKM) + ' km' + (r.missed ? '. ' + fmtNum(r.missed) + ' km logged as missed.' : '.'));
      drawForm({ Date: row.Date, VehicleID: row.VehicleID, DriverID: row.DriverID });
      if (canView()) loadList(); else drawMine();
    } catch (e) {
      b.disabled = false; b.innerHTML = icon('check') + 'Save trip';
      if (e.code === 'CONFIRM') return confirmBox(e.message, () => saveTrip(f, true));
      err.textContent = e.message; err.hidden = false;
    }
  }
  function confirmBox(msg, yes) {
    dialog('<h3>' + icon('alert') + 'Please check</h3><ul class="warn-list">' + msg.split('\n').map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      '<div class="actions"><button class="btn" data-dclose>Go back and correct</button><button class="btn btn-primary" id="yesSave">Save anyway</button></div>', (d, close) => {
      d.querySelector('#yesSave').onclick = () => { close(); yes(); };
    });
  }

  // "User" role: the trips they entered recently (they cannot see everyone's trips or change saved ones).
  function drawMine() {
    const c = $('#mineCard'); if (!c) return;
    const rows = (T.meta && T.meta.mine) || [];
    c.innerHTML = '<h3 class="sec-title">' + icon('history') + 'Your recent entries<small>Saved trips cannot be changed. Ask an Admin if one is wrong.</small></h3>' +
      (rows.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Vehicle</th><th>Date</th><th>Driver</th><th>Route</th><th class="num">Start</th><th class="num">End</th><th class="num">Km</th></tr></thead><tbody>' +
        rows.slice(0, 30).map(r => '<tr><td class="key-cell">' + esc(r.VehicleNo) + '</td><td>' + esc(fmtDate(r.Date)) + '</td><td>' + esc(r.DriverName) + '</td><td>' + esc(r.Route) + '</td><td class="num">' + km(r.StartKM) + '</td><td class="num">' + km(r.EndKM) + '</td><td class="num"><b>' + km(r.RunKM) + '</b></td></tr>').join('') +
        '</tbody></table></div>' : '<div class="empty" style="padding:24px">' + icon('route') + '<p>No trips entered yet.</p></div>');
    TM.labelCells(c);
  }

  // ------------------------------------------------------------ trip list (Manager and above)
  function drawListShell() {
    const st = T.list, c = $('#tripListCard');
    const vs = vehicles().slice().sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo));
    const ds = drivers().slice().sort((a, b) => a.DriverName.localeCompare(b.DriverName));
    c.innerHTML = '<div class="toolbar">' +
      '<label class="search input-icon"><span data-icon="search"></span><input class="input" id="tq" placeholder="Search route, driver, trip ID" value="' + esc(st.q) + '"></label>' +
      '<input class="input month" type="month" id="tMonth" value="' + esc(st.month) + '" title="Month (clear it for all months)">' +
      '<select id="tVeh"><option value="">All vehicles</option>' + vs.map(v => '<option value="' + esc(v.VehicleID) + '"' + (st.vehicle === v.VehicleID ? ' selected' : '') + '>' + esc(v.VehicleNo) + (v.Active === 'No' ? ' (inactive)' : '') + '</option>').join('') + '</select>' +
      '<select id="tDrv"><option value="">All drivers</option>' + ds.map(d => '<option value="' + esc(d.DriverID) + '"' + (st.driver === d.DriverID ? ' selected' : '') + '>' + esc(d.DriverName) + '</option>').join('') + '</select>' +
      '<span class="grow"></span>' + (isSuper() ? '<button class="btn" id="tXl">' + icon('download') + 'Excel</button>' : '') + '</div><div id="tBody"><div class="loading">' + icon('loader') + 'Loading trips from the Google Sheet. The first time after a while this can take up to half a minute...</div></div>';
    TM.hydrate(c);
    let tmr;
    $('#tq').oninput = e => { clearTimeout(tmr); tmr = setTimeout(() => { st.q = e.target.value; st.page = 1; loadList(); }, 350); };
    $('#tMonth').onchange = e => { st.month = e.target.value; st.page = 1; loadList(); };
    $('#tVeh').onchange = e => { st.vehicle = e.target.value; st.page = 1; loadList(); };
    $('#tDrv').onchange = e => { st.driver = e.target.value; st.page = 1; loadList(); };
    if ($('#tXl')) $('#tXl').onclick = downloadTrips;
    TM.searchSelect($('#tVeh'), 'Search vehicle'); TM.searchSelect($('#tDrv'), 'Search driver');
    loadList();
  }
  function listQuery(extra) {
    const st = T.list, p = new URLSearchParams();
    if (st.month) { p.set('from', st.month + '-01'); p.set('to', monthEnd(st.month)); }
    if (st.vehicle) p.set('vehicle', st.vehicle);
    if (st.driver) p.set('driver', st.driver);
    if (st.q.trim()) p.set('q', st.q.trim());
    Object.entries(extra || {}).forEach(([k, v]) => p.set(k, v));
    return p.toString();
  }
  let listSeq = 0;
  async function loadList() {
    const st = T.list, box = $('#tBody'); if (!box) return;
    const seq = ++listSeq;
    try {
      const r = await api('/api/trips/list?' + listQuery({ page: st.page, per: 10 }));
      if (seq !== listSeq || !$('#tBody')) return;
      st.page = r.page;
      const head = '<tr><th>Date</th><th>Vehicle</th><th>Driver</th><th>Route</th><th class="num">Start km</th><th class="num">End km</th><th class="num">Km</th><th class="num">Pax</th><th>Trip ID</th></tr>';
      const body = r.rows.map(t => '<tr class="' + (isAdmin() ? 'click' : '') + '" data-id="' + esc(t.TripID) + '"><td class="key-cell">' + esc(fmtDate(t.Date)) + '</td><td><b>' + esc(t.VehicleNo) + '</b></td><td>' + esc(t.DriverName || '-') + (t.DriverName && !t.DriverID ? ' <span class="chip muted-chip" title="Name as typed in the old app; not matched to the Driver master">old name</span>' : '') + '</td><td>' + esc(t.Route || '-') + '</td>' +
        '<td class="num">' + km(t.StartKM) + '</td><td class="num">' + km(t.EndKM) + '</td><td class="num"><b>' + km(t.RunKM) + '</b></td><td class="num">' + km(t.Passengers) + '</td><td class="id-cell">' + esc(t.TripID) + (t.Source === 'AppSheet' ? '<br><small>old app</small>' : '') + '</td></tr>').join('');
      box.innerHTML = '<div class="sum-bar"><span><b>' + fmtNum(r.total) + '</b> trip' + (r.total === 1 ? '' : 's') + '</span><span><b>' + fmtNum(r.km) + '</b> km</span><span class="muted">' + (st.month ? monthName(st.month) : 'All months') + ' · ' + fmtNum(r.allTrips) + ' trips in the sheet</span></div>' +
        (r.rows.length ? '<div class="table-wrap"><table class="grid cards"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' + TM.pager(r.page, r.pages, r.total, r.total)
          : '<div class="empty">' + icon('route') + '<p>No trips match these filters.</p></div>');
      TM.labelCells(box);
      box.querySelectorAll('[data-page]').forEach(b => b.onclick = () => { st.page = Number(b.dataset.page); loadList(); });
      if (isAdmin()) box.querySelectorAll('tbody tr[data-id]').forEach(tr => tr.onclick = () => { const t = r.rows.find(x => x.TripID === tr.dataset.id); if (t) editTrip(t); });
    } catch (e) { if (seq === listSeq && $('#tBody')) box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
  async function downloadTrips() {
    const b = $('#tXl'); b.disabled = true;
    try {
      const [X, r] = await Promise.all([loadXlsx(), api('/api/trips/list?' + listQuery({ all: 1 }))]);
      const head = ['Trip ID', 'Date', 'Vehicle', 'Driver', 'Employee ID', 'Route', 'Start km', 'End km', 'Km', 'Passengers', 'Remarks', 'Source', 'Entered by', 'Entered at'];
      const body = r.rows.map(t => [t.TripID, fmtDate(t.Date), t.VehicleNo, t.DriverName, (drvOf(t.DriverID) || {}).EmployeeID || '', t.Route, t.StartKM, t.EndKM, t.RunKM, t.Passengers, t.Remarks, t.Source === 'AppSheet' ? 'Old app' : 'App', t.CreatedBy, t.CreatedAt]);
      xlFile(X, 'Trips', head, body, 'Trips ' + (T.list.month || 'all') + ' ' + todayIso() + '.xlsx');
    } catch (e) { toast(e.message, true); }
    finally { b.disabled = false; }
  }
  function xlFile(X, sheet, head, body, name) {
    const ws = X.utils.aoa_to_sheet([head].concat(body));
    ws['!cols'] = head.map((h, i) => ({ wch: Math.min(45, Math.max(9, h.length + 2, ...body.slice(0, 300).map(r => String(r[i] ?? '').length + 1))) }));
    head.forEach((h, i) => { ws[X.utils.encode_cell({ r: 0, c: i })].s = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '13254A' } } }; });
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, sheet); X.writeFile(wb, name);
  }

  // Admin: change or delete a saved trip.
  function editTrip(t) {
    const d = TM.drawer('Trip · ' + t.TripID + (t.Source === 'AppSheet' ? ' · old app' : ''), t.VehicleNo + ' · ' + fmtDate(t.Date));
    const v = vehOf(t.VehicleID), bus = v && v.VehicleType === 'Bus';
    const vs = vehicles().slice().sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo));
    const ds = drivers().slice().sort((a, b) => a.DriverName.localeCompare(b.DriverName));
    d.form.innerHTML =
      '<label class="field"><span>Date</span><input class="input" type="date" name="Date" value="' + esc(t.Date) + '"></label>' +
      '<label class="field"><span>Vehicle</span><select class="input" name="VehicleID">' + vs.map(x => '<option value="' + esc(x.VehicleID) + '"' + (x.VehicleID === t.VehicleID ? ' selected' : '') + '>' + esc(x.VehicleNo) + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Driver</span><select class="input" name="DriverID">' + (!t.DriverID ? '<option value="">' + esc(t.DriverName || '-') + ' (old name, not in the Driver master)</option>' : '') + ds.map(x => '<option value="' + esc(x.DriverID) + '"' + (x.DriverID === t.DriverID ? ' selected' : '') + '>' + esc(x.DriverName) + ' (' + esc(x.EmployeeID) + ')</option>').join('') + '</select></label>' +
      '<label class="field"><span>Route</span><input class="input" name="Route" value="' + esc(t.Route) + '" style="text-transform:uppercase"></label>' +
      '<div class="grid-2 tight"><label class="field"><span>Start km</span><input class="input" type="number" step="any" name="StartKM" value="' + esc(t.StartKM) + '"></label>' +
      '<label class="field"><span>End km</span><input class="input" type="number" step="any" name="EndKM" value="' + esc(t.EndKM) + '"></label></div>' +
      '<label class="field" id="ePax"' + (bus ? '' : ' hidden') + '><span>Passengers (head count)' + (t.Source === 'AppSheet' ? '' : '<i class="req">*</i>') + '</span><input class="input" type="number" step="1" name="Passengers" value="' + esc(t.Passengers) + '"></label>' +
      '<label class="field"><span>Remarks</span><input class="input" name="Remarks" value="' + esc(t.Remarks) + '"></label>' +
      '<div class="audit"><span>Entered by ' + esc(t.CreatedBy || '-') + (t.CreatedAt ? ' on ' + esc(t.CreatedAt) : '') + '</span>' + (t.UpdatedAt ? '<span>Last changed by ' + esc(t.UpdatedBy) + ' on ' + esc(t.UpdatedAt) + '</span>' : '') +
      '<span>Changing a trip does not change missed km entries. Deleting a trip also deletes the missed km entry it made.</span></div>' +
      '<div class="form-error" id="eErr" hidden></div>';
    d.foot.innerHTML = '<button class="btn btn-ghost btn-danger" type="button" id="eDel">' + icon('x') + 'Delete</button><span class="grow"></span><button class="btn" type="button" id="eCancel">Cancel</button><button class="btn btn-primary" type="button" id="eSave">' + icon('check') + 'Save</button>';
    const f = d.form;
    TM.searchSelect(f.VehicleID, 'Search vehicle'); TM.searchSelect(f.DriverID, 'Search driver name or employee ID');
    f.VehicleID.onchange = () => { const x = vehOf(f.VehicleID.value); $('#ePax').hidden = !x || x.VehicleType !== 'Bus'; };
    $('#eCancel').onclick = d.close;
    const save = async confirm => {
      const err = $('#eErr'); err.hidden = true;
      const row = { TripID: t.TripID, Date: f.Date.value, VehicleID: f.VehicleID.value, DriverID: f.DriverID.value, DriverName: t.DriverName, Route: f.Route.value, StartKM: f.StartKM.value, EndKM: f.EndKM.value, Passengers: $('#ePax').hidden ? '' : f.Passengers.value, Remarks: f.Remarks.value };
      try { await api('/api/trips/save', { row, confirm }); d.close(); toast('Saved ' + t.TripID + '.'); loadList(); }
      catch (e) { if (e.code === 'CONFIRM') return confirmBox(e.message, () => save(true)); err.textContent = e.message; err.hidden = false; }
    };
    $('#eSave').onclick = () => save(false);
    $('#eDel').onclick = () => dialog('<h3>' + icon('alert') + 'Delete trip ' + esc(t.TripID) + '?</h3><p>' + esc(t.VehicleNo) + ', ' + esc(fmtDate(t.Date)) + ', ' + esc(t.Route) + ' (' + km(t.StartKM) + ' to ' + km(t.EndKM) + '). The row is removed from the Google Sheet and cannot be brought back from the app.</p>' +
      '<div class="actions"><button class="btn" data-dclose>Keep it</button><button class="btn btn-primary" id="doDel">Delete trip</button></div>', (dd, close) => {
      dd.querySelector('#doDel').onclick = async () => {
        try { const r = await api('/api/trips/delete', { TripID: t.TripID }); close(); d.close(); toast('Deleted ' + t.TripID + (r.missedRemoved ? ' and its missed km entry.' : '.')); loadList(); }
        catch (e) { close(); toast(e.message, true); }
      };
    });
  }

  // ------------------------------------------------------------ running km report
  async function renderRunning() {
    setTitle('Running km', 'Reports');
    $('#content').innerHTML = tabs('running') + '<div class="card"><div class="toolbar"><label class="field-inline"><span>Month</span><input class="input month" type="month" id="rMonth" value="' + esc(T.runMonth) + '" max="' + todayIso().slice(0, 7) + '"></label><span class="grow"></span>' +
      '<button class="btn" id="rPrint">' + icon('file') + 'Print</button>' + (isSuper() ? '<button class="btn" id="rXl">' + icon('download') + 'Excel</button>' : '') + '</div><div id="rBody"><div class="loading">' + icon('loader') + 'Working out running km...</div></div></div>';
    wireTabs();
    $('#rMonth').onchange = e => { if (e.target.value) { T.runMonth = e.target.value; loadRunning(); } };
    $('#rPrint').onclick = () => window.print();
    loadRunning();
  }
  let runData = null;
  async function loadRunning() {
    const box = $('#rBody');
    box.innerHTML = '<div class="loading">' + icon('loader') + 'Working out running km (the first time after a while this can take up to half a minute)...</div>';
    try {
      const r = runData = await api('/api/trips/running?month=' + T.runMonth);
      const tot = r.rows.reduce((a, x) => { a.trips += x.trips; a.km += x.km; a.odo += x.odo || 0; a.un += x.unrecorded || 0; a.missed += x.missed || 0; return a; }, { trips: 0, km: 0, odo: 0, un: 0, missed: 0 });
      const used = r.rows.filter(x => x.trips);
      const unPill = v => v === null ? '<span class="muted">-</span>' : v === 0 ? '0' : '<span class="pill ' + (v > 0 ? 'warn' : 'bad') + '">' + fmtNum(v) + '</span>';
      let lastType = '';
      const body = r.rows.map(x => {
        const grp = x.VehicleType !== lastType ? '<tr class="group"><td colspan="10">' + esc(x.VehicleType) + '</td></tr>' : ''; lastType = x.VehicleType;
        return grp + '<tr class="' + (x.trips ? '' : 'idle') + '"><td class="key-cell">' + esc(x.VehicleNo) + '</td><td class="num">' + fmtNum(x.trips) + '</td><td class="num">' + fmtNum(x.days) + '</td>' +
          '<td class="num">' + km(x.opening) + (x.openingFrom && x.openingFrom !== 'last month' ? '<br><small class="muted">' + esc(x.openingFrom) + '</small>' : '') + '</td><td class="num">' + km(x.closing) + '</td>' +
          '<td class="num"><b>' + km(x.odo) + '</b></td><td class="num">' + km(x.trips ? x.km : null) + '</td><td class="num">' + unPill(x.unrecorded) + '</td><td class="num">' + (x.missed ? fmtNum(x.missed) : '-') + '</td><td>' + (x.trips ? '' : '<span class="pill muted">No trips</span>') + '</td></tr>';
      }).join('');
      box.innerHTML = '<div class="print-title"><h2>Running km · ' + esc(monthName(r.month)) + '</h2></div>' +
        '<div class="sum-bar"><span><b>' + used.length + '</b> vehicles ran</span><span><b>' + fmtNum(tot.trips) + '</b> trips</span><span><b>' + fmtNum(Math.round(tot.odo)) + '</b> odometer km</span><span><b>' + fmtNum(Math.round(tot.km)) + '</b> trip km</span>' +
        (tot.missed ? '<span><b>' + fmtNum(tot.missed) + '</b> missed km logged</span>' : '') + '</div>' +
        '<div class="table-wrap"><table class="grid report"><thead><tr><th>Vehicle</th><th class="num">Trips</th><th class="num">Days run</th><th class="num">Opening km</th><th class="num">Closing km</th><th class="num">Odometer km</th><th class="num">Trip km</th><th class="num">Unrecorded km</th><th class="num">Missed km logged</th><th></th></tr></thead><tbody>' + body +
        '<tr class="total"><td>Total</td><td class="num">' + fmtNum(tot.trips) + '</td><td></td><td></td><td></td><td class="num">' + fmtNum(Math.round(tot.odo)) + '</td><td class="num">' + fmtNum(Math.round(tot.km)) + '</td><td class="num">' + fmtNum(Math.round(tot.un)) + '</td><td class="num">' + fmtNum(tot.missed) + '</td><td></td></tr></tbody></table></div>' +
        '<p class="foot-note"><b>Opening km</b> = end km of the vehicle\'s last trip before the month (or its Opening KM / first start km when it has no earlier trip). <b>Closing km</b> = end km of its last trip in the month. ' +
        '<b>Odometer km</b> = closing - opening. <b>Trip km</b> = sum of the trips. <b>Unrecorded km</b> = odometer km - trip km: km the vehicle ran without a trip entry (a negative number points to a typing mistake in a km reading).</p>';
      if ($('#rXl')) $('#rXl').onclick = async () => {
        try {
          const X = await loadXlsx();
          xlFile(X, 'Running km', ['Vehicle', 'Type', 'Trips', 'Days run', 'Opening km', 'Closing km', 'Odometer km', 'Trip km', 'Unrecorded km', 'Missed km logged'],
            r.rows.map(x => [x.VehicleNo, x.VehicleType, x.trips, x.days, x.opening ?? '', x.closing ?? '', x.odo ?? '', x.trips ? x.km : '', x.unrecorded ?? '', x.missed || '']), 'Running km ' + r.month + '.xlsx');
        } catch (e) { toast(e.message, true); }
      };
    } catch (e) { box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }

  // ------------------------------------------------------------ missed km
  async function renderMissed() {
    setTitle('Missed km', 'Reports');
    $('#content').innerHTML = tabs('missed') + '<div class="card"><div class="toolbar"><label class="field-inline"><span>Month</span><input class="input month" type="month" id="mMonth" value="' + esc(T.missMonth) + '"></label><span class="grow"></span><button class="btn" id="mPrint">' + icon('file') + 'Print</button></div><div id="mBody"><div class="loading">' + icon('loader') + 'Loading...</div></div></div>';
    wireTabs();
    $('#mMonth').onchange = e => { T.missMonth = e.target.value; loadMissed(); };
    $('#mPrint').onclick = () => window.print();
    loadMissed();
  }
  async function loadMissed() {
    const box = $('#mBody');
    try {
      const r = await api('/api/trips/missed?month=' + (T.missMonth || ''));
      const total = r.rows.reduce((s, x) => s + (Number(x.GapKM) || 0), 0);
      const byV = new Map(); r.rows.forEach(x => byV.set(x.VehicleNo, (byV.get(x.VehicleNo) || 0) + (Number(x.GapKM) || 0)));
      box.innerHTML = '<div class="print-title"><h2>Missed km · ' + esc(T.missMonth ? monthName(T.missMonth) : 'All months') + '</h2></div>' +
        '<div class="sum-bar"><span><b>' + fmtNum(r.rows.length) + '</b> entries</span><span><b>' + fmtNum(total) + '</b> km missed</span><span><b>' + byV.size + '</b> vehicles</span></div>' +
        (r.rows.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Date</th><th>Vehicle</th><th class="num">Last end km</th><th class="num">Start km entered</th><th class="num">Missed km</th><th>Trip</th><th>Entered by</th></tr></thead><tbody>' +
          r.rows.map(x => '<tr><td class="key-cell">' + esc(fmtDate(x.Date)) + '</td><td><b>' + esc(x.VehicleNo) + '</b></td><td class="num">' + km(x.LastEndKM) + '</td><td class="num">' + km(x.StartKM) + '</td><td class="num"><span class="pill warn">' + km(x.GapKM) + '</span></td><td class="id-cell">' + esc(x.TripID) + '</td><td>' + esc(x.CreatedBy) + '<br><small class="muted">' + esc(x.CreatedAt) + '</small></td></tr>').join('') +
          '</tbody></table></div>' : '<div class="empty">' + icon('check') + '<p>No missed km in this month.</p></div>') +
        '<p class="foot-note">A missed km entry is made when a trip\'s start km is above the vehicle\'s last end km: those km were run without a trip entry. Old trips copied from AppSheet do not make missed km entries; the Running km report shows their gaps as unrecorded km.</p>';
      TM.labelCells(box);
    } catch (e) { box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
  // Shared with the fuel and maintenance screens.
  Object.assign(TM, { xlFile, confirmBox, monthName, monthEnd });
})();
