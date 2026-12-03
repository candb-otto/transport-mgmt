/* Fuel: fuel entry with product and automatic KMPL, the fuel price list (rate per bunk and product with an
   "effective from" date), fuel list, monthly KMPL per vehicle and bunk-wise rate comparison. */
(function () {
  'use strict';
  const TM = window.TM;
  const { api, S, $, esc, icon, toast, dialog, setTitle, fmtNum, fmtDate, todayIso, isAdmin, isSuper, canView, loadXlsx } = TM;

  const PICK_MAX = 5;   // up to this many bunks / products are shown as buttons; more become a searchable list
  const F = { meta: null, list: { month: todayIso().slice(0, 7), vehicle: '', bunk: '', product: '', q: '', page: 1 }, kMonth: todayIso().slice(0, 7), bMonth: todayIso().slice(0, 7) };
  const canAdd = () => isAdmin() || (S.user.Screens || []).includes('Fuel');
  const vehicles = () => (S.data.Vehicles || []);
  const drivers = () => (S.data.Drivers || []);
  const bunks = () => (S.data.Bunks || []);
  const products = () => (S.data.Products || []);
  const rates = () => (S.data.FuelRates || []);
  const drvOf = id => drivers().find(d => d.DriverID === id);
  const bunkOf = id => bunks().find(b => b.BunkID === id);
  const prodOf = id => products().find(p => p.ProductID === id);
  const forKmpl = id => { const p = prodOf(id); return !p || p.ForKMPL !== 'No'; };
  const unitOf = id => { const p = prodOf(id); return p && p.Unit ? p.Unit.toLowerCase() : 'litre'; };
  const n = v => (v === '' || v === null || v === undefined) ? '-' : fmtNum(v);
  const rs = v => (v === '' || v === null || v === undefined) ? '-' : '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const r2 = x => Math.round(x * 100) / 100;
  const idNo = id => Number(String(id || '').split('-')[1]) || 0;
  // Price list rate of a bunk and product on a date (latest "effective from" on or before the date).
  function rateOn(bunkId, productId, date) {
    let best = null;
    rates().forEach(r => {
      if (r.BunkID !== bunkId || r.ProductID !== productId || !r.EffectiveFrom || r.EffectiveFrom > date) return;
      if (!best || r.EffectiveFrom > best.EffectiveFrom || (r.EffectiveFrom === best.EffectiveFrom && idNo(r.RateID) > idNo(best.RateID))) best = r;
    });
    return best;
  }

  TM.pages.fuel = function (view) {
    if (!canView() && !canAdd()) { location.hash = '#/home'; return; }
    if (view === 'kmpl' && canView()) return renderKmpl();
    if (view === 'bunks' && canView()) return renderBunks();
    if (view === 'rates') return renderRates();
    renderFuel();
  };
  function tabs(on) {
    const list = [['', 'Fuel entries', 'fuel'], ['rates', 'Price list', 'sheet']].concat(canView() ? [['kmpl', 'KMPL', 'chart'], ['bunks', 'Bunk rates', 'store']] : []);
    return '<div class="seg page-tabs">' + list.map(t => '<button type="button" data-go="' + t[0] + '" class="' + (on === t[0] ? 'on' : '') + '">' + icon(t[2]) + esc(t[1]) + '</button>').join('') + '</div>';
  }
  function wireTabs() { document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { location.hash = '#/fuel' + (b.dataset.go ? '/' + b.dataset.go : ''); }); }

  // ------------------------------------------------------------ buttons or list
  // A choice with up to PICK_MAX options is a row of buttons (value in a hidden input); more options = a searchable list.
  // opts: [{ v, t, sub }]. keep = { v, t } for a saved value that is not in the list any more (shown as the first option).
  function pickField(name, label, opts, sel, keep, cls) {
    const head = '<span>' + esc(label) + '<i class="req">*</i></span>';
    if (opts.length && opts.length <= PICK_MAX && !keep) {
      return '<div class="field ' + (cls || '') + '">' + head + '<div class="seg pick" data-pick="' + name + '">' +
        opts.map(o => '<button type="button" data-v="' + esc(o.v) + '" class="' + (o.v === sel ? 'on' : '') + '"' + (o.sub ? ' title="' + esc(o.sub) + '"' : '') + '>' + esc(o.t) + '</button>').join('') +
        '</div><input type="hidden" name="' + name + '" value="' + esc(sel || '') + '"></div>';
    }
    return '<label class="field ' + (cls || '') + '">' + head + '<select class="input" name="' + name + '">' + (keep ? '<option value="' + esc(keep.v) + '">' + esc(keep.t) + '</option>' : '<option value="">Choose</option>') +
      opts.map(o => '<option value="' + esc(o.v) + '"' + (o.v === sel ? ' selected' : '') + '>' + esc(o.t) + (o.sub ? ' · ' + esc(o.sub) : '') + '</option>').join('') + '</select></label>';
  }
  function wirePick(f, name, search) {
    const el = f[name];
    if (el.tagName === 'SELECT') { TM.searchSelect(el, search); return; }
    f.querySelectorAll('[data-pick="' + name + '"] button').forEach(b => b.onclick = () => setPick(f, name, b.dataset.v));
  }
  function setPick(f, name, v) {
    const el = f[name];
    if (el.value === v) return;
    el.value = v;
    if (el._ss) el._ss.sync();
    f.querySelectorAll('[data-pick="' + name + '"] button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    el.dispatchEvent(new Event('change'));
  }
  const bunkOpts = all => bunks().filter(b => all || b.Active !== 'No').sort((a, b) => a.BunkName.localeCompare(b.BunkName)).map(b => ({ v: b.BunkID, t: b.BunkName, sub: b.Location }));
  const prodOpts = all => products().filter(p => all || p.Active !== 'No').map(p => ({ v: p.ProductID, t: p.ProductName }));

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
      S.data.FuelRates = F.meta.rates;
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
  // The fields, shared by the new-entry form and the Admin's edit panel.
  function fields(k, edit) {
    const oldBunk = edit && !k.BunkID && k.BunkName ? { v: '', t: k.BunkName + ' (not in Fuel Bunks)' } : null;
    return '<label class="field"><span>Date<i class="req">*</i></span><input class="input" type="date" name="Date" max="' + esc(F.meta.today) + '" value="' + esc(k.Date || F.meta.today) + '"></label>' +
      '<label class="field"><span>Vehicle<i class="req">*</i></span><select class="input" name="VehicleID"><option value="">Choose vehicle</option>' + vehicleOptions(k.VehicleID, edit) + '</select></label>' +
      '<label class="field"><span>Driver<i class="req">*</i></span><select class="input" name="DriverID">' + (edit && !k.DriverID ? '<option value="">' + esc(k.DriverName || '-') + '</option>' : '<option value="">Choose driver</option>') + driverOptions(k.DriverID, edit) + '</select></label>' +
      '<label class="field"><span>Odometer km<i class="req f-odo-req">*</i></span><input class="input" type="number" inputmode="decimal" step="any" name="OdometerKM" value="' + esc(k.OdometerKM ?? '') + '"><small class="f-last">&nbsp;</small></label>' +
      pickField('ProductID', 'Product', prodOpts(edit), k.ProductID || '', null, edit ? '' : 'span-2') +
      pickField('BunkID', 'Fuel bunk', bunkOpts(edit), k.BunkID || '', oldBunk, edit ? '' : 'span-2') +
      '<label class="field"><span class="f-qty">Litres<i class="req">*</i></span><input class="input" type="number" inputmode="decimal" step="any" name="Litres" value="' + esc(k.Litres ?? '') + '"><small class="f-kmpl">&nbsp;</small></label>' +
      '<label class="field"><span class="f-rlab">Rate per litre (₹)<i class="req">*</i></span><input class="input" type="number" inputmode="decimal" step="any" name="Rate" value="' + esc(k.Rate ?? '') + '"><small class="f-rate">&nbsp;</small></label>' +
      '<label class="field"><span>Amount (₹)</span><input class="input" name="Amount" readonly tabindex="-1" placeholder="Quantity x rate"></label>' +
      '<label class="field' + (edit ? ' span-2' : '') + '"><span>Remarks</span><input class="input" name="Remarks" placeholder="Optional" value="' + esc(k.Remarks || '') + '"></label>';
  }
  // Hints: last filling, km since then and the KMPL it gives, the price list rate. editId = the entry being changed.
  function wire(f, editId) {
    TM.searchSelect(f.VehicleID, 'Search vehicle number or model');
    TM.searchSelect(f.DriverID, 'Search driver name or employee ID');
    wirePick(f, 'ProductID', 'Search product');
    wirePick(f, 'BunkID', 'Search bunk');
    const q = s => f.querySelector(s);
    const prevOf = id => { const l = F.meta.last[id]; return l && l.id !== editId ? l : null; };
    const calc = () => {
      const lit = Number(f.Litres.value), rate = Number(f.Rate.value), odo = Number(f.OdometerKM.value);
      f.Amount.value = f.Litres.value !== '' && f.Rate.value !== '' ? r2(lit * rate).toLocaleString('en-IN') : '';
      const pid = f.ProductID.value, km = forKmpl(pid), unit = unitOf(pid);
      q('.f-odo-req').hidden = !km;
      f.OdometerKM.placeholder = km ? '' : 'Optional';
      q('.f-qty').innerHTML = (unit === 'litre' ? 'Litres' : 'Quantity (' + esc(unit) + ')') + '<i class="req">*</i>';
      q('.f-rlab').innerHTML = 'Rate per ' + esc(unit) + ' (₹)<i class="req">*</i>';
      const id = f.VehicleID.value, l = prevOf(id), t = F.meta.trip[id];
      let h = !id ? '&nbsp;' : !km ? 'Not used for KMPL' : l ? 'Last filling ' + fmtNum(l.km) + ' km on ' + esc(fmtDate(l.d)) : 'No earlier filling in the app';
      if (id && t) h += '<br>Last trip end km ' + fmtNum(t.km) + ' (' + esc(fmtDate(t.d)) + ')';
      q('.f-last').innerHTML = h;
      let k = '&nbsp;';
      if (km && l && f.OdometerKM.value !== '' && lit > 0) {
        const run = r2(odo - l.km);
        k = run > 0 ? '<b>' + fmtNum(run) + ' km</b> since last filling · <b>' + r2(run / lit) + ' KMPL</b>' : '<span class="txt-bad">Odometer is not above the last filling</span>';
      }
      q('.f-kmpl').innerHTML = k;
      const bid = f.BunkID.value, lr = bid && pid && f.Date.value ? rateOn(bid, pid, f.Date.value) : null;
      let rh = '&nbsp;';
      if (bid && pid) {
        rh = lr ? 'Price list ₹' + lr.Rate + ' from ' + esc(fmtDate(lr.EffectiveFrom)) : 'No price list rate yet for this bunk and product';
        if (lr && f.Rate.value !== '' && Math.abs(Number(lr.Rate) - rate) >= 0.005) rh += ' · <span class="txt-bad">differs</span>';
      }
      q('.f-rate').innerHTML = rh;
    };
    // New entries take the price list rate when the bunk, product or date changes.
    const fillRate = () => { if (editId) return; const lr = f.BunkID.value && f.ProductID.value ? rateOn(f.BunkID.value, f.ProductID.value, f.Date.value) : null; f.Rate.value = lr ? lr.Rate : ''; calc(); };
    f.VehicleID.addEventListener('change', () => {
      const id = f.VehicleID.value, l = F.meta.last[id];
      if (!editId && !f.DriverID.value && F.meta.driver[id] && drvOf(F.meta.driver[id]) && drvOf(F.meta.driver[id]).Active !== 'No') { f.DriverID.value = F.meta.driver[id]; f.DriverID._ss.sync(); }
      if (!editId && !f.ProductID.value) {
        const p = prodOf(F.meta.product[id]) && prodOf(F.meta.product[id]).Active !== 'No' ? F.meta.product[id] : (products().find(x => x.Active !== 'No' && x.ForKMPL !== 'No') || {}).ProductID;
        if (p) setPick(f, 'ProductID', p);
      }
      if (!editId && !f.BunkID.value && l && l.bunk && bunkOf(l.bunk) && bunkOf(l.bunk).Active !== 'No') setPick(f, 'BunkID', l.bunk);
      calc();
    });
    f.BunkID.addEventListener('change', fillRate);
    f.ProductID.addEventListener('change', fillRate);
    f.Date.addEventListener('change', fillRate);
    ['OdometerKM', 'Litres', 'Rate'].forEach(k => f[k].addEventListener('input', calc));
    calc();
  }
  const rowOf = f => ({ Date: f.Date.value, VehicleID: f.VehicleID.value, DriverID: f.DriverID.value, ProductID: f.ProductID.value, BunkID: f.BunkID.value, OdometerKM: f.OdometerKM.value, Litres: f.Litres.value, Rate: f.Rate.value, Remarks: f.Remarks.value });

  // Warnings and the price list question in one box. go(opts) saves again with { confirm, rateAction }.
  function fuelConfirm(e, go) {
    const rq = e.extra && e.extra.rate, warns = rq ? (e.extra.warns || []) : String(e.message || '').split('\n').filter(Boolean);
    const rateHtml = rq ? '<div class="rate-ask"><p><b>' + esc(rq.product) + ' at ' + esc(rq.bunk) + '</b>: ' +
      (rq.list !== null ? 'the price list says <b>₹' + rq.list + '</b> (from ' + esc(fmtDate(rq.from)) + '). You entered <b>₹' + rq.entered + '</b>.' : 'the price list has no rate yet. You entered <b>₹' + rq.entered + '</b>.') +
      '</p><p class="muted">Update the price list to ₹' + rq.entered + ' from ' + esc(fmtDate(rq.date)) + '? Later entries at this bunk then get the new rate.</p></div>' : '';
    dialog('<h3>' + icon('alert') + 'Please check</h3>' + (warns.length ? '<ul class="warn-list">' + warns.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + rateHtml +
      '<div class="actions"><button class="btn" data-dclose>Go back and correct</button>' +
      (rq ? '<button class="btn" id="fKeep">Save, keep price list</button><button class="btn btn-primary" id="fUpd">Save and update price list</button>' : '<button class="btn btn-primary" id="fYes">Save anyway</button>') + '</div>', (d, close) => {
      const on = (id, opts) => { const b = d.querySelector(id); if (b) b.onclick = () => { close(); go(opts); }; };
      on('#fYes', { confirm: true });
      on('#fKeep', { confirm: true, rateAction: 'keep' });
      on('#fUpd', { confirm: true, rateAction: 'update' });
    });
  }
  function afterRate(r) {
    if (r.rates) S.data.FuelRates = r.rates;
    return r.rateAdded ? ' Price list: ' + r.rateAdded.ProductName + ' at ' + r.rateAdded.BunkName + ' ₹' + r.rateAdded.Rate + ' from ' + fmtDate(r.rateAdded.EffectiveFrom) + '.' : '';
  }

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
    f.onsubmit = ev => { ev.preventDefault(); save(f, {}); };
    f.VehicleID.parentNode.querySelector('.ss-btn').focus();
  }
  async function save(f, opts) {
    const err = $('#fuelErr'), b = $('#fuelSave');
    err.hidden = true;
    const row = rowOf(f);
    const miss = [['Date', 'date'], ['VehicleID', 'vehicle'], ['DriverID', 'driver'], ['ProductID', 'product'], ['BunkID', 'bunk']].concat(forKmpl(row.ProductID) ? [['OdometerKM', 'odometer']] : [], [['Litres', 'quantity'], ['Rate', 'rate']])
      .filter(x => String(row[x[0]]).trim() === '').map(x => x[1]);
    if (miss.length) { err.textContent = 'Please fill in: ' + miss.join(', ') + '.'; err.hidden = false; return; }
    b.disabled = true; b.innerHTML = icon('loader', 'spin-i') + 'Saving...';
    try {
      const r = await api('/api/fuel/save', Object.assign({ row }, opts));
      const e = r.entry;
      if (forKmpl(e.ProductID) && e.OdometerKM !== '') F.meta.last[e.VehicleID] = { d: e.Date, km: Number(e.OdometerKM), id: e.FuelID, bunk: e.BunkID, product: e.ProductID };
      F.meta.driver[e.VehicleID] = e.DriverID;
      F.meta.product[e.VehicleID] = e.ProductID;
      F.meta.mine.unshift(e);
      toast('Saved ' + r.id + ' · ' + fmtNum(e.Litres) + ' ' + (unitOf(e.ProductID) === 'litre' ? 'L' : unitOf(e.ProductID)) + ' ' + e.ProductName + (e.KMPL !== '' ? ' · ' + e.KMPL + ' KMPL' : '') + '.' + afterRate(r));
      drawForm({ Date: row.Date });
      if (canView()) loadList(); else drawMine();
    } catch (e) {
      b.disabled = false; b.innerHTML = icon('check') + 'Save fuel entry';
      if (e.code === 'CONFIRM') return fuelConfirm(e, o => save(f, o));
      err.textContent = e.message; err.hidden = false;
    }
  }

  function drawMine() {
    const c = $('#fuelMine'); if (!c) return;
    const rows = (F.meta && F.meta.mine) || [];
    c.innerHTML = '<h3 class="sec-title">' + icon('history') + 'Your recent entries<small>Saved entries cannot be changed. Ask an Admin if one is wrong.</small></h3>' +
      (rows.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Vehicle</th><th>Date</th><th>Product</th><th>Bunk</th><th class="num">Odometer</th><th class="num">Qty</th><th class="num">Amount</th><th class="num">KMPL</th></tr></thead><tbody>' +
        rows.slice(0, 30).map(r => '<tr><td class="key-cell">' + esc(r.VehicleNo) + '</td><td>' + esc(fmtDate(r.Date)) + '</td><td>' + esc(r.ProductName || '-') + '</td><td>' + esc(r.BunkName) + '</td><td class="num">' + n(r.OdometerKM) + '</td><td class="num">' + n(r.Litres) + '</td><td class="num">' + rs(r.Amount) + '</td><td class="num"><b>' + n(r.KMPL) + '</b></td></tr>').join('') +
        '</tbody></table></div>' : '<div class="empty" style="padding:24px">' + icon('fuel') + '<p>No fuel entries yet.</p></div>');
    TM.labelCells(c);
  }

  // ------------------------------------------------------------ list (Manager and above)
  function drawListShell() {
    const st = F.list, c = $('#fuelListCard');
    const opt = (list, sel) => list.map(o => '<option value="' + esc(o.v) + '"' + (sel === o.v ? ' selected' : '') + '>' + esc(o.t) + '</option>').join('');
    c.innerHTML = '<div class="toolbar">' +
      '<label class="search input-icon"><span data-icon="search"></span><input class="input" id="fq" placeholder="Search vehicle, driver, bunk, ID" value="' + esc(st.q) + '"></label>' +
      '<input class="input month" type="month" id="fMonth" value="' + esc(st.month) + '" title="Month (clear it for all months)">' +
      '<select id="fVeh"><option value="">All vehicles</option>' + vehicles().slice().sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo)).map(v => '<option value="' + esc(v.VehicleID) + '"' + (st.vehicle === v.VehicleID ? ' selected' : '') + '>' + esc(v.VehicleNo) + '</option>').join('') + '</select>' +
      '<select id="fProd" class="input" style="width:auto"><option value="">All products</option>' + opt(prodOpts(true), st.product) + '</select>' +
      '<select id="fBunk"><option value="">All bunks</option>' + opt(bunkOpts(true), st.bunk) + '</select>' +
      '<span class="grow"></span>' + (isAdmin() ? '<a class="btn" href="#/upload/Fuel">' + icon('upload') + 'Upload old entries</a>' : '') + (isSuper() ? '<button class="btn" id="fXl">' + icon('download') + 'Excel</button>' : '') + '</div><div id="fBody"><div class="loading">' + icon('loader') + 'Loading fuel entries...</div></div>';
    TM.hydrate(c);
    let tmr;
    $('#fq').oninput = e => { clearTimeout(tmr); tmr = setTimeout(() => { st.q = e.target.value; st.page = 1; loadList(); }, 350); };
    $('#fMonth').onchange = e => { st.month = e.target.value; st.page = 1; loadList(); };
    $('#fVeh').onchange = e => { st.vehicle = e.target.value; st.page = 1; loadList(); };
    $('#fBunk').onchange = e => { st.bunk = e.target.value; st.page = 1; loadList(); };
    $('#fProd').onchange = e => { st.product = e.target.value; st.page = 1; loadList(); };
    if ($('#fXl')) $('#fXl').onclick = download;
    TM.searchSelect($('#fVeh'), 'Search vehicle'); TM.searchSelect($('#fBunk'), 'Search bunk');
    loadList();
  }
  function query(extra) {
    const st = F.list, p = new URLSearchParams();
    if (st.month) { p.set('from', st.month + '-01'); p.set('to', TM.monthEnd(st.month)); }
    if (st.vehicle) p.set('vehicle', st.vehicle);
    if (st.bunk) p.set('bunk', st.bunk);
    if (st.product) p.set('product', st.product);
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
      const head = '<tr><th>Date</th><th>Vehicle</th><th>Driver</th><th>Product</th><th>Bunk</th><th class="num">Odometer</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th><th class="num">Km</th><th class="num">KMPL</th><th>Fuel ID</th></tr>';
      const body = r.rows.map(x => '<tr class="' + (isAdmin() ? 'click' : '') + '" data-id="' + esc(x.FuelID) + '"><td class="key-cell">' + esc(fmtDate(x.Date)) + '</td><td><b>' + esc(x.VehicleNo) + '</b></td><td>' + esc(x.DriverName || '-') + '</td>' +
        '<td>' + esc(x.ProductName || '-') + '</td><td>' + esc(x.BunkName) + (x.BunkName && !x.BunkID ? ' <span class="chip muted-chip">not in master</span>' : '') + '</td><td class="num">' + n(x.OdometerKM) + '</td><td class="num">' + n(x.Litres) + '</td><td class="num">' + rs(x.Rate) + '</td><td class="num">' + rs(x.Amount) + '</td>' +
        '<td class="num">' + n(x.RunKM) + '</td><td class="num"><b>' + n(x.KMPL) + '</b></td><td class="id-cell">' + esc(x.FuelID) + (x.Source === 'Excel' ? '<br><small>Excel</small>' : '') + '</td></tr>').join('');
      box.innerHTML = '<div class="sum-bar"><span><b>' + fmtNum(r.total) + '</b> filling' + (r.total === 1 ? '' : 's') + '</span><span><b>' + fmtNum(r.litres) + '</b> ' + (st.product ? esc(unitOf(st.product)) + 's' : 'litres / units') + '</span><span><b>' + rs(r.amount) + '</b></span><span class="muted">' + (st.month ? TM.monthName(st.month) : 'All months') + ' · ' + fmtNum(r.allRows) + ' entries in the sheet</span></div>' +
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
      const head = ['Fuel ID', 'Date', 'Vehicle', 'Driver', 'Product', 'Bunk', 'Odometer km', 'Quantity', 'Rate', 'Amount', 'Previous km', 'Km', 'KMPL', 'Remarks', 'Source', 'Entered by', 'Entered at'];
      TM.xlFile(X, 'Fuel', head, r.rows.map(x => [x.FuelID, fmtDate(x.Date), x.VehicleNo, x.DriverName, x.ProductName, x.BunkName, x.OdometerKM, x.Litres, x.Rate, x.Amount, x.PrevKM, x.RunKM, x.KMPL, x.Remarks, x.Source || 'App', x.CreatedBy, x.CreatedAt]),
        'Fuel ' + (F.list.month || 'all') + ' ' + todayIso() + '.xlsx');
    } catch (e) { toast(e.message, true); }
    finally { b.disabled = false; }
  }

  // Admin: change or delete a saved entry.
  async function edit(x) {
    if (!F.meta) { try { F.meta = await api('/api/fuel/meta'); S.data.FuelRates = F.meta.rates; } catch (e) { return toast(e.message, true); } }
    const d = TM.drawer('Fuel · ' + x.FuelID, x.VehicleNo + ' · ' + fmtDate(x.Date));
    d.form.innerHTML = '<div class="grid-2 tight">' + fields(x, true) + '</div>' +
      '<div class="audit"><span>Entered by ' + esc(x.CreatedBy || '-') + (x.CreatedAt ? ' on ' + esc(x.CreatedAt) : '') + (x.Source === 'Excel' ? ' (Excel upload)' : '') + '</span>' + (x.UpdatedAt ? '<span>Last changed by ' + esc(x.UpdatedBy) + ' on ' + esc(x.UpdatedAt) + '</span>' : '') +
      '<span>KMPL of this vehicle\'s next filling is worked out again after a change or delete.</span></div><div class="form-error" id="eErr" hidden></div>';
    d.foot.innerHTML = '<button class="btn btn-ghost btn-danger" type="button" id="eDel">' + icon('x') + 'Delete</button><span class="grow"></span><button class="btn" type="button" id="eCancel">Cancel</button><button class="btn btn-primary" type="button" id="eSave">' + icon('check') + 'Save</button>';
    const f = d.form;
    wire(f, x.FuelID);
    $('#eCancel').onclick = d.close;
    const go = async opts => {
      const err = $('#eErr'); err.hidden = true;
      try { const r = await api('/api/fuel/save', Object.assign({ row: Object.assign(rowOf(f), { FuelID: x.FuelID }) }, opts)); d.close(); toast('Saved ' + x.FuelID + '.' + afterRate(r)); refreshMeta(); loadList(); }
      catch (e) { if (e.code === 'CONFIRM') return fuelConfirm(e, go); err.textContent = e.message; err.hidden = false; }
    };
    $('#eSave').onclick = () => go({});
    $('#eDel').onclick = () => dialog('<h3>' + icon('alert') + 'Delete ' + esc(x.FuelID) + '?</h3><p>' + esc(x.VehicleNo) + ', ' + esc(fmtDate(x.Date)) + ', ' + n(x.Litres) + ' ' + esc(x.ProductName || 'litres') + ' at ' + esc(x.BunkName) + '. The row is removed from the Google Sheet and cannot be brought back from the app.</p>' +
      '<div class="actions"><button class="btn" data-dclose>Keep it</button><button class="btn btn-primary" id="doDel">Delete entry</button></div>', (dd, close) => {
      dd.querySelector('#doDel').onclick = async () => {
        try { await api('/api/fuel/delete', { id: x.FuelID }); close(); d.close(); toast('Deleted ' + x.FuelID + '.'); refreshMeta(); loadList(); }
        catch (e) { close(); toast(e.message, true); }
      };
    });
  }
  async function refreshMeta() { try { F.meta = await api('/api/fuel/meta'); S.data.FuelRates = F.meta.rates; } catch (e) { /* hints refresh on the next visit */ } }

  // ------------------------------------------------------------ price list
  async function renderRates() {
    setTitle('Fuel price list', canView() ? 'Reports' : 'Daily Entries');
    $('#content').innerHTML = tabs('rates') + '<div class="stack"><div class="card card-pad" id="rNow"><div class="loading">' + icon('loader') + 'Loading...</div></div>' +
      (canAdd() ? '<div class="card card-pad" id="rAdd"></div>' : '') + '<div class="card" id="rHist"></div></div>';
    wireTabs();
    try { const r = await api('/api/fuel/rates'); S.data.FuelRates = r.rates; } catch (e) { $('#rNow').innerHTML = '<div class="form-error">' + esc(e.message) + '</div>'; return; }
    drawRates();
    if (canAdd()) drawRateForm();
  }
  function drawRates() {
    const today = todayIso(), bs = bunks().filter(b => b.Active !== 'No').sort((a, b) => a.BunkName.localeCompare(b.BunkName)), ps = products().filter(p => p.Active !== 'No');
    $('#rNow').innerHTML = '<h3 class="sec-title">' + icon('sheet') + 'Rates today<small>' + esc(fmtDate(today)) + ' · used on new fuel entries</small></h3>' +
      (bs.length && ps.length ? '<div class="table-wrap"><table class="grid report"><thead><tr><th>Bunk</th>' + ps.map(p => '<th class="num">' + esc(p.ProductName) + '<br><small class="muted">per ' + esc((p.Unit || 'Litre').toLowerCase()) + '</small></th>').join('') + '</tr></thead><tbody>' +
        bs.map(b => '<tr><td class="key-cell">' + esc(b.BunkName) + (b.Location ? '<br><small class="muted">' + esc(b.Location) + '</small>' : '') + '</td>' + ps.map(p => { const r = rateOn(b.BunkID, p.ProductID, today); return '<td class="num">' + (r ? '<b>' + rs(r.Rate) + '</b><br><small class="muted">from ' + esc(fmtDate(r.EffectiveFrom)) + '</small>' : '<span class="muted">-</span>') + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table></div>'
        : '<div class="empty" style="padding:24px">' + icon('fuel') + '<p>Add your bunks in Masters > Fuel Bunks and products in Masters > Fuel Products first.</p></div>');
    const hist = rates().slice().sort((a, b) => (a.EffectiveFrom !== b.EffectiveFrom ? (a.EffectiveFrom < b.EffectiveFrom ? 1 : -1) : idNo(b.RateID) - idNo(a.RateID)));
    $('#rHist').innerHTML = '<div class="card-pad" style="padding-bottom:0"><h3 class="sec-title">' + icon('history') + 'Rate history<small>' + fmtNum(hist.length) + ' rates</small></h3></div>' +
      (hist.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Effective from</th><th>Bunk</th><th>Product</th><th class="num">Rate</th><th>Remarks</th><th>Added by</th>' + (isAdmin() ? '<th></th>' : '') + '</tr></thead><tbody>' +
        hist.slice(0, 200).map(r => '<tr><td class="key-cell">' + esc(fmtDate(r.EffectiveFrom)) + '</td><td>' + esc(r.BunkName) + '</td><td>' + esc(r.ProductName) + '</td><td class="num"><b>' + rs(r.Rate) + '</b></td><td>' + esc(r.Remarks || '') + '</td><td>' + esc(r.UpdatedBy || r.CreatedBy || '') + '<br><small class="muted">' + esc(r.UpdatedAt || '') + '</small></td>' +
          (isAdmin() ? '<td><button class="btn btn-ghost btn-danger btn-sm" data-del="' + esc(r.RateID) + '">' + icon('x') + 'Delete</button></td>' : '') + '</tr>').join('') + '</tbody></table></div>'
        : '<div class="empty" style="padding:24px">' + icon('sheet') + '<p>No rates yet. Add the first rates above.</p></div>');
    TM.labelCells($('#rHist'));
    $('#rHist').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      const r = rates().find(x => x.RateID === b.dataset.del); if (!r) return;
      dialog('<h3>' + icon('alert') + 'Delete this rate?</h3><p>' + esc(r.ProductName) + ' at ' + esc(r.BunkName) + ', ₹' + esc(r.Rate) + ' from ' + esc(fmtDate(r.EffectiveFrom)) + '. Saved fuel entries keep their rate; new entries use the rate before it.</p>' +
        '<div class="actions"><button class="btn" data-dclose>Keep it</button><button class="btn btn-primary" id="doDel">Delete rate</button></div>', (dd, close) => {
        dd.querySelector('#doDel').onclick = async () => {
          try { const x = await api('/api/fuel/rate-delete', { id: r.RateID }); S.data.FuelRates = x.rates; close(); toast('Rate deleted.'); drawRates(); }
          catch (e) { close(); toast(e.message, true); }
        };
      });
    });
  }
  function drawRateForm() {
    $('#rAdd').innerHTML = '<h3 class="sec-title">' + icon('plus') + 'Add a new rate<small>Fuel entries on or after the "effective from" date get this rate</small></h3>' +
      '<form id="rForm" class="trip-form" novalidate autocomplete="off">' + pickField('BunkID', 'Bunk', bunkOpts(false), '', null, 'span-2') + pickField('ProductID', 'Product', prodOpts(false), '', null, 'span-2') +
      '<label class="field"><span>Rate (₹)<i class="req">*</i></span><input class="input" type="number" inputmode="decimal" step="any" name="Rate"><small class="r-now">&nbsp;</small></label>' +
      '<label class="field"><span>Effective from<i class="req">*</i></span><input class="input" type="date" name="EffectiveFrom" value="' + esc(todayIso()) + '"></label>' +
      '<label class="field span-2"><span>Remarks</span><input class="input" name="Remarks" placeholder="Optional, e.g. price revision"></label>' +
      '<div class="form-error span-all" id="rErr" hidden></div><div class="span-all trip-actions"><button class="btn btn-primary" type="submit" id="rSave">' + icon('check') + 'Save rate</button></div></form>';
    const f = $('#rForm');
    wirePick(f, 'BunkID', 'Search bunk'); wirePick(f, 'ProductID', 'Search product');
    const hint = () => { const r = f.BunkID.value && f.ProductID.value ? rateOn(f.BunkID.value, f.ProductID.value, f.EffectiveFrom.value || todayIso()) : null; f.querySelector('.r-now').innerHTML = r ? 'Now ₹' + r.Rate + ' from ' + esc(fmtDate(r.EffectiveFrom)) : '&nbsp;'; };
    ['BunkID', 'ProductID', 'EffectiveFrom'].forEach(k => f[k].addEventListener('change', hint));
    f.onsubmit = async ev => {
      ev.preventDefault();
      const err = $('#rErr'), b = $('#rSave'); err.hidden = true;
      const row = { BunkID: f.BunkID.value, ProductID: f.ProductID.value, Rate: f.Rate.value, EffectiveFrom: f.EffectiveFrom.value, Remarks: f.Remarks.value };
      const miss = [['BunkID', 'bunk'], ['ProductID', 'product'], ['Rate', 'rate'], ['EffectiveFrom', 'effective from']].filter(x => !String(row[x[0]]).trim()).map(x => x[1]);
      if (miss.length) { err.textContent = 'Please fill in: ' + miss.join(', ') + '.'; err.hidden = false; return; }
      b.disabled = true;
      try {
        const r = await api('/api/fuel/rate', { row });
        S.data.FuelRates = r.rates;
        toast((r.saved.changed ? 'Changed: ' : 'Added: ') + r.saved.ProductName + ' at ' + r.saved.BunkName + ' ₹' + r.saved.Rate + ' from ' + fmtDate(r.saved.EffectiveFrom) + '.');
        drawRates(); drawRateForm();
      } catch (e) { err.textContent = e.message; err.hidden = false; b.disabled = false; }
    };
  }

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
      const tot = r.rows.reduce((a, x) => { a.fills += x.fills; a.litres += x.litres || 0; a.amount += x.amount || 0; a.other += x.other || 0; return a; }, { fills: 0, litres: 0, amount: 0, other: 0 });
      const change = x => { if (x.kmpl === null || x.prev === null || x.kmpl === undefined) return '-'; const c = r2(x.kmpl - x.prev); return c === 0 ? '0' : '<span class="' + (c > 0 ? 'txt-good' : 'txt-bad') + '">' + (c > 0 ? '▲ +' : '▼ ') + c + '</span>'; };
      let last = '';
      const body = r.rows.map(x => {
        const grp = x.VehicleType !== last ? '<tr class="group"><td colspan="10">' + esc(x.VehicleType) + '</td></tr>' : ''; last = x.VehicleType;
        if (!x.fills) return grp + '<tr class="idle"><td class="key-cell">' + esc(x.VehicleNo) + '</td><td class="num">0</td><td colspan="7"></td><td class="num">' + (x.other ? rs(x.other) : '<span class="pill muted">No filling</span>') + '</td></tr>';
        return grp + '<tr><td class="key-cell">' + esc(x.VehicleNo) + '</td><td class="num">' + x.fills + '</td><td class="num">' + fmtNum(x.litres) + '</td><td class="num">' + rs(x.amount) + '</td>' +
          '<td class="num">' + (x.km ? fmtNum(x.km) : '-') + '</td><td class="num"><b>' + n(x.kmpl) + '</b></td><td class="num">' + n(x.prev) + '</td><td class="num">' + change(x) + '</td><td class="num muted">' + (x.low !== null && x.low !== undefined ? x.low + ' - ' + x.high : '') + '</td><td class="num">' + (x.other ? rs(x.other) : '-') + '</td></tr>';
      }).join('');
      box.innerHTML = '<div class="print-title"><h2>KMPL · ' + esc(TM.monthName(r.month)) + '</h2></div>' +
        '<div class="sum-bar"><span><b>' + used.length + '</b> vehicles filled</span><span><b>' + fmtNum(tot.fills) + '</b> fillings</span><span><b>' + fmtNum(r2(tot.litres)) + '</b> litres</span><span><b>' + rs(r2(tot.amount)) + '</b> fuel</span>' + (tot.other ? '<span><b>' + rs(r2(tot.other)) + '</b> other products</span>' : '') + '</div>' +
        '<div class="table-wrap"><table class="grid report"><thead><tr><th>Vehicle</th><th class="num">Fillings</th><th class="num">Litres</th><th class="num">Amount</th><th class="num">Km</th><th class="num">KMPL</th><th class="num">' + esc(TM.monthName(r.prevMonth)) + '</th><th class="num">Change</th><th class="num">Lowest - highest</th><th class="num">Other products</th></tr></thead><tbody>' + body +
        '<tr class="total"><td>Total</td><td class="num">' + fmtNum(tot.fills) + '</td><td class="num">' + fmtNum(r2(tot.litres)) + '</td><td class="num">' + rs(r2(tot.amount)) + '</td><td colspan="5"></td><td class="num">' + rs(r2(tot.other)) + '</td></tr></tbody></table></div>' +
        '<p class="foot-note"><b>KMPL</b> = km since the previous filling / litres of the filling, added up for the month (total km / total litres of the fillings that have a previous filling). Only products marked "Counts for KMPL" (Diesel, Petrol) are used; ' +
        '<b>Other products</b> = the amount of oils, coolant and the like. A vehicle\'s first filling in the app has no km yet. <b>Lowest - highest</b> = the single fillings\' KMPL; a very low or high one usually points to a mistyped odometer or a missed filling.</p>';
      if ($('#rXl')) $('#rXl').onclick = async () => {
        try { const X = await loadXlsx(); TM.xlFile(X, 'KMPL', ['Vehicle', 'Type', 'Fillings', 'Litres', 'Amount', 'Km', 'KMPL', 'KMPL ' + r.prevMonth, 'Lowest', 'Highest', 'Other products'],
          r.rows.map(x => [x.VehicleNo, x.VehicleType, x.fills, x.litres ?? '', x.amount ?? '', x.km ?? '', x.kmpl ?? '', x.prev ?? '', x.low ?? '', x.high ?? '', x.other || '']), 'KMPL ' + r.month + '.xlsx'); }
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
      const best = {};
      r.rows.filter(x => x.fills && x.avg !== null).forEach(x => { const k = x.ProductID || ''; (best[k] = best[k] || []).push(x.avg); });
      Object.keys(best).forEach(k => { best[k] = best[k].length > 1 ? Math.min(...best[k]) : null; });
      const tot = r.rows.reduce((a, x) => { a.fills += x.fills; a.amount += x.amount; return a; }, { fills: 0, amount: 0 });
      let last = null;
      const body = r.rows.map(x => {
        const g = x.ProductName !== last ? '<tr class="group"><td colspan="9">' + esc(x.ProductName) + '</td></tr>' : ''; last = x.ProductName;
        return g + '<tr class="' + (x.fills ? '' : 'idle') + '"><td class="key-cell">' + esc(x.BunkName) + (x.Location ? '<br><small class="muted">' + esc(x.Location) + '</small>' : '') + (!x.BunkID ? ' <span class="chip muted-chip">not in master</span>' : '') + '</td>' +
          '<td class="num">' + rs(x.listRate) + (x.listFrom ? '<br><small class="muted">from ' + esc(fmtDate(x.listFrom)) + '</small>' : '') + '</td><td class="num">' + fmtNum(x.fills) + '</td><td class="num">' + fmtNum(x.vehicles) + '</td><td class="num">' + fmtNum(x.litres) + '</td><td class="num">' + rs(x.amount) + '</td>' +
          '<td class="num"><b>' + rs(x.avg) + '</b>' + (best[x.ProductID || ''] !== null && best[x.ProductID || ''] !== undefined && x.avg === best[x.ProductID || ''] ? ' <span class="pill good">Lowest</span>' : '') + '</td><td class="num">' + rs(x.low) + '</td><td class="num">' + rs(x.high) + '</td></tr>';
      }).join('');
      box.innerHTML = '<div class="print-title"><h2>Bunk-wise rate comparison · ' + esc(TM.monthName(r.month)) + '</h2></div>' +
        '<div class="sum-bar"><span><b>' + fmtNum(tot.fills) + '</b> fillings</span><span><b>' + rs(r2(tot.amount)) + '</b></span></div>' +
        (r.rows.length ? '<div class="table-wrap"><table class="grid report"><thead><tr><th>Bunk</th><th class="num">Price list</th><th class="num">Fillings</th><th class="num">Vehicles</th><th class="num">Quantity</th><th class="num">Amount</th><th class="num">Average rate</th><th class="num">Lowest</th><th class="num">Highest</th></tr></thead><tbody>' + body + '</tbody></table></div>'
          : '<div class="empty">' + icon('fuel') + '<p>No fillings and no price list rates for this month.</p></div>') +
        '<p class="foot-note">Grouped by product. <b>Average rate</b> = amount / quantity of the month\'s fillings at that bunk. <b>Price list</b> = the rate in the Fuel Price List at the end of the month.</p>';
      if ($('#rXl')) $('#rXl').onclick = async () => {
        try { const X = await loadXlsx(); TM.xlFile(X, 'Bunk rates', ['Product', 'Bunk', 'Location', 'Price list', 'Price list from', 'Fillings', 'Vehicles', 'Quantity', 'Amount', 'Average rate', 'Lowest', 'Highest'],
          r.rows.map(x => [x.ProductName, x.BunkName, x.Location, x.listRate ?? '', x.listFrom ? fmtDate(x.listFrom) : '', x.fills, x.vehicles, x.litres, x.amount, x.avg ?? '', x.low ?? '', x.high ?? '']), 'Bunk rates ' + r.month + '.xlsx'); }
        catch (e) { toast(e.message, true); }
      };
    } catch (e) { box.innerHTML = '<div class="empty">' + icon('alert') + '<p>' + esc(e.message) + '</p></div>'; }
  }
})();
