/* Upload Data screen: Excel upload into a master list, and the one-time copy from the old AppSheet file. */
(function () {
  'use strict';
  const { api, S, $, esc, icon, toast, setTitle, loadXlsx, fmtNum, todayIso, isAdmin } = window.TM;
  const LISTS = ['Vehicles', 'Drivers', 'Vendors', 'Bunks', 'Products', 'OTSlabs'];
  const norm = s => String(s === undefined || s === null ? '' : s).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
  const U = { tab: 'Vehicles', file: null, rows: null, check: null, old: null, entry: 'Fuel', entryRows: null };

  TM.pages.upload = function (tab) {
    if (!isAdmin()) { location.hash = '#/home'; return; }
    if (tab && LISTS.includes(tab)) { U.tab = tab; U.rows = null; U.check = null; }
    const toEntry = tab === 'Fuel' || tab === 'Maintenance';
    if (toEntry) U.entry = tab;
    setTitle('Upload Data', 'Uploads');
    $('#content').innerHTML = '<div class="stack">' +
      '<div class="card card-pad"><h3 class="sec-title">' + icon('history') + 'Copy from the old AppSheet app<small>One time, masters now; history in the later phases</small></h3>' +
      '<div class="up-steps" style="margin-bottom:16px">' +
      step(1, 'Download the old sheet', 'Open "Otto Transport App" in Google Sheets > File > Download > Microsoft Excel (.xlsx).') +
      step(2, 'Choose the file here', 'The app reads the Vehicle, Driver and vendor names (Maintenance, Tyre, Battery tabs) and converts them.') +
      step(3, 'Check, then copy', 'Nothing is saved until you click Copy. Running it again only updates what changed.') + '</div>' +
      '<div class="up-form"><label class="drop" id="oldDrop">' + icon('upload') + '<div><b>Choose "Otto Transport App.xlsx"</b><br><small>or drop it here</small></div><input type="file" id="oldFile" accept=".xlsx,.xls" hidden></label></div>' +
      '<div id="oldBody" style="margin-top:16px"></div></div>' +

      entryCard() +

      '<div class="card card-pad"><h3 class="sec-title">' + icon('sheet') + 'Upload an Excel file into a list<small>New rows are added; rows with the same key are updated</small></h3>' +
      '<div class="up-form" style="margin-bottom:14px"><label class="field"><span>List</span><select id="upTab">' + LISTS.map(t => '<option value="' + t + '"' + (t === U.tab ? ' selected' : '') + '>' + esc(S.schema[t].title) + '</option>').join('') + '</select></label>' +
      '<button class="btn" id="tplBtn">' + icon('download') + 'Download template</button></div>' +
      '<div class="map-note" id="keyNote"></div>' +
      '<div class="up-form" style="margin-top:12px"><label class="drop" id="upDrop">' + icon('upload') + '<div><b>Choose the filled Excel file</b><br><small>.xlsx, .xls or .csv - first sheet is read</small></div><input type="file" id="upFile" accept=".xlsx,.xls,.csv" hidden></label></div>' +
      '<div id="upBody" style="margin-top:16px"></div></div>' +

      '<div class="card"><div class="card-pad" style="padding-bottom:0"><h3 class="sec-title">' + icon('history') + 'Recent uploads</h3></div><div id="logBody"></div></div>' +
      '</div>';
    $('#upTab').onchange = e => { U.tab = e.target.value; U.rows = null; U.check = null; $('#upBody').innerHTML = ''; keyNote(); };
    $('#tplBtn').onclick = () => template(U.tab);
    wireDrop('upDrop', 'upFile', readUpload);
    wireDrop('oldDrop', 'oldFile', readOld);
    wireEntry();
    keyNote(); drawLog();
    if (toEntry) setTimeout(() => $('#entryCard').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    if (U.old) drawOld();
  };
  const step = (n, t, s) => '<div class="up-step"><span class="up-num">' + n + '</span><div><strong>' + esc(t) + '</strong><small>' + esc(s) + '</small></div></div>';
  function wireDrop(dropId, inputId, fn) {
    const d = $('#' + dropId), inp = $('#' + inputId);
    inp.onchange = () => { if (inp.files[0]) fn(inp.files[0]); inp.value = ''; };
    d.addEventListener('dragover', e => { e.preventDefault(); d.classList.add('over'); });
    d.addEventListener('dragleave', () => d.classList.remove('over'));
    d.addEventListener('drop', e => { e.preventDefault(); d.classList.remove('over'); if (e.dataTransfer.files[0]) fn(e.dataTransfer.files[0]); });
  }
  const upCols = t => S.schema[t].cols.filter(c => !['id', 'audit', 'hidden'].includes(c.t));
  function keyNote() {
    const def = S.schema[U.tab], key = def.key && def.cols.find(c => c.k === def.key);
    $('#keyNote').innerHTML = key ? 'Rows are matched by <b>' + esc(key.label) + '</b>: a row with a ' + esc(key.label.toLowerCase()) + ' that is already saved updates it (empty cells keep the saved value); a new one is added.'
      : 'Every row in the file is added as a new ' + esc(TM.singular(U.tab)) + '.';
  }

  // ------------------------------------------------------------ template
  async function template(t) {
    try {
      const X = await loadXlsx(), def = S.schema[t], cols = upCols(t);
      const head = cols.map(c => c.label + (c.req ? ' *' : ''));
      const ws = X.utils.aoa_to_sheet([head]);
      ws['!cols'] = head.map(h => ({ wch: Math.max(14, h.length + 4) }));
      head.forEach((h, i) => { ws[X.utils.encode_cell({ r: 0, c: i })].s = { font: { bold: true, color: { rgb: '0B2014' } }, fill: { fgColor: { rgb: 'F8A51A' } } }; });
      const help = [['Column', 'Required', 'What to fill']].concat(cols.map(c => [c.label, c.req ? 'Yes' : '',
        [c.t === 'select' || c.t === 'multi' ? 'One of: ' + c.options.join(' / ') + (c.t === 'multi' ? ' (several allowed, comma separated)' : '') : '',
          c.t === 'date' ? 'Date, e.g. 31-12-2026' : '', c.t === 'time' ? 'Time, e.g. 22:30' : '', c.t === 'int' ? 'Whole number' : '', c.t === 'num' ? 'Number' : '',
          c.t === 'bool' ? 'Active or Inactive (empty = Active)' : '', c.k === def.key ? 'Used to find an existing row' : '', c.hint || ''].filter(Boolean).join('. ')]));
      const hs = X.utils.aoa_to_sheet(help);
      hs['!cols'] = [{ wch: 28 }, { wch: 10 }, { wch: 90 }];
      ['A1', 'B1', 'C1'].forEach(a => { hs[a].s = { font: { bold: true, color: { rgb: '0B2014' } }, fill: { fgColor: { rgb: 'F8A51A' } } }; });
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, ws, def.title.slice(0, 30));
      X.utils.book_append_sheet(wb, hs, 'How to fill');
      X.writeFile(wb, def.title + ' - upload template.xlsx');
    } catch (e) { toast(e.message, true); }
  }

  // ------------------------------------------------------------ upload into a list
  async function readUpload(file) {
    const body = $('#upBody');
    body.innerHTML = '<div class="loading" style="padding:20px">' + icon('loader') + 'Reading ' + esc(file.name) + '...</div>';
    try {
      const X = await loadXlsx(), wb = X.read(await file.arrayBuffer(), { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const grid = X.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true, blankrows: false });
      const cols = upCols(U.tab);
      const hr = grid.findIndex(r => r.filter(x => matchCol(cols, x)).length >= 1);
      if (hr < 0) throw new Error('No known column headings were found in the first sheet. Download the template to see the headings.');
      const map = grid[hr].map(h => matchCol(cols, h));
      const used = [...new Set(map.filter(Boolean).map(c => c.label))], ignored = grid[hr].filter((h, i) => String(h).trim() && !map[i]);
      const rows = [];
      for (let r = hr + 1; r < grid.length; r++) {
        const o = { __line: r + 1 }; let any = false;
        map.forEach((c, i) => { if (c && String(grid[r][i]).trim() !== '') { o[c.k] = grid[r][i]; any = true; } });
        if (any) rows.push(o);
      }
      if (!rows.length) throw new Error('The file has headings but no rows.');
      U.file = file.name; U.rows = rows;
      const missingReq = cols.filter(c => c.req && !map.includes(c)).map(c => c.label);
      body.innerHTML = '<p class="map-note"><b>' + fmtNum(rows.length) + ' rows</b> found in "' + esc(file.name) + '". Columns used: ' + used.map(esc).join(', ') + '.' +
        (ignored.length ? ' Not used: ' + ignored.map(esc).join(', ') + '.' : '') + (missingReq.length ? '<br><span style="color:var(--bad)">Required column(s) missing: ' + missingReq.map(esc).join(', ') + ' (only fine if every row already exists).</span>' : '') + '</p><div id="upCheck"></div>';
      await runCheck('upCheck', U.tab, rows, file.name, () => { U.rows = null; });
    } catch (e) { body.innerHTML = '<div class="form-error">' + esc(e.message) + '</div>'; }
  }
  function matchCol(cols, h) {
    const n = norm(h); if (!n) return null;
    return cols.find(c => norm(c.label) === n || norm(c.k) === n) || null;
  }

  // Checks the rows on the server (nothing saved), shows the result and offers the import button.
  async function runCheck(boxId, tab, rows, fileName, onDone) {
    const box = $('#' + boxId);
    box.innerHTML = '<div class="loading" style="padding:16px">' + icon('loader') + 'Checking ' + fmtNum(rows.length) + ' rows...</div>';
    try {
      const r = await api('/api/import', { tab, rows, dryRun: true, fileName });
      const c = r.counts, todo = c.new + c.update;
      box.innerHTML = counts(c) + errorsTable(r.results, tab) +
        '<div class="up-form" style="margin-top:14px">' + (todo ? '<button class="btn btn-primary" id="' + boxId + 'Go">' + icon('check') + 'Save ' + fmtNum(todo) + ' row' + (todo === 1 ? '' : 's') + ' to ' + esc(S.schema[tab].title) + '</button>' : '<span class="pill good">Nothing new to save</span>') +
        (c.error ? '<span class="muted" style="font-size:13px">Rows with problems are skipped. Fix them in the file and upload it again.</span>' : '') + '</div>';
      const go = $('#' + boxId + 'Go');
      if (go) go.onclick = async () => {
        go.disabled = true; go.innerHTML = icon('loader', 'spin-i') + 'Saving...';
        try {
          const s = await api('/api/import', { tab, rows, dryRun: false, fileName });
          S.data[tab] = s.rows;
          box.innerHTML = counts(s.counts, true) + '<p class="map-note" style="margin-top:10px">' + icon('check') + ' Saved: ' + fmtNum(s.counts.new) + ' added, ' + fmtNum(s.counts.update) + ' updated' + (s.counts.error ? ', ' + fmtNum(s.counts.error) + ' skipped' : '') + '. <a href="#/m/' + tab + '">Open ' + esc(S.schema[tab].title) + '</a></p>';
          toast(S.schema[tab].title + ': ' + s.counts.new + ' added, ' + s.counts.update + ' updated.');
          await refreshLog();
          if (onDone) onDone(s);
        } catch (e) { toast(e.message, true); go.disabled = false; go.innerHTML = icon('check') + 'Try again'; }
      };
      return r;
    } catch (e) { box.innerHTML = '<div class="form-error">' + esc(e.message) + '</div>'; return null; }
  }
  function counts(c, done) {
    return '<div class="counts"><div class="c-new"><b>' + fmtNum(c.new) + '</b><span>' + (done ? 'Added' : 'New') + '</span></div><div class="c-update"><b>' + fmtNum(c.update) + '</b><span>' + (done ? 'Updated' : 'Will update') + '</span></div>' +
      '<div><b>' + fmtNum(c.same) + '</b><span>Already the same</span></div><div class="c-error"><b>' + fmtNum(c.error) + '</b><span>' + (done ? 'Skipped' : 'Problems') + '</span></div></div>';
  }
  function errorsTable(results, tab) {
    const bad = results.filter(r => r.status === 'error');
    if (!bad.length) return '';
    return '<h4 style="margin:16px 0 8px;font-size:13px">Rows with problems' + (bad.length > 50 ? ' (first 50 of ' + bad.length + ')' : '') + '</h4><div class="table-wrap"><table class="grid"><thead><tr><th class="num">Row in file</th><th>Problem</th></tr></thead><tbody>' +
      bad.slice(0, 50).map(r => '<tr><td class="num">' + r.line + '</td><td><ul class="err-list">' + r.errors.map(e => '<li>' + esc(e) + '</li>').join('') + '</ul></td></tr>').join('') + '</tbody></table></div>';
  }

  // ------------------------------------------------------------ recent uploads
  async function refreshLog() { try { const r = await api('/api/data'); S.imports = r.imports || []; drawLog(); } catch (e) { /* the list just stays as it was */ } }
  function drawLog() {
    const l = S.imports || [];
    $('#logBody').innerHTML = l.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>When</th><th>List</th><th>File</th><th class="num">Added</th><th class="num">Updated</th><th class="num">Skipped</th><th>By</th></tr></thead><tbody>' +
      l.map(r => '<tr><td>' + esc(r.ImportedAt) + '</td><td>' + esc((S.schema[r.Tab] || {}).title || r.Tab) + '</td><td>' + esc(r.FileName || '-') + '</td><td class="num">' + fmtNum(r.Added) + '</td><td class="num">' + fmtNum(r.Updated) + '</td><td class="num">' + fmtNum(r.Skipped) + '</td><td>' + esc(r.ImportedBy) + '</td></tr>').join('') + '</tbody></table></div>'
      : '<div class="empty" style="padding:24px">' + icon('database') + '<p>No uploads yet.</p></div>';
    TM.labelCells($('#logBody'));
  }

  // ------------------------------------------------------------ old AppSheet file
  // Old tab -> what happens with it. "later" tabs are copied when their screens are built.
  const LATER = { 'General Checkup': 'Later, with the service due alerts (24 checkups)',
    'Tyre': 'Phase 5 (Tyres; vendor names are taken now)', 'Tyre Change': 'Phase 5 (Tyre fitting)', 'Rebutton Bills': 'Phase 5 (Retreads; vendor names are taken now)', 'Rebutton': 'Phase 5 (Retreads)',
    'Battery': 'Phase 5 (Batteries; vendor names are taken now)', 'Battery Change': 'Phase 5 (Battery changes)', 'OT Slab': 'Enter the slabs in Masters > OT Slabs (the old tab is a free layout)' };
  const up = s => String(s === undefined || s === null ? '' : s).trim().replace(/\s+/g, ' ').toUpperCase();
  const title = s => String(s || '').toLowerCase().replace(/\b[a-z]/g, m => m.toUpperCase());

  async function readOld(file) {
    const body = $('#oldBody');
    body.innerHTML = '<div class="loading" style="padding:20px">' + icon('loader') + 'Reading ' + esc(file.name) + ' (the trip sheet is large, this can take a few seconds)...</div>';
    try {
      const X = await loadXlsx();
      const buf = await file.arrayBuffer();
      const names = X.read(buf, { type: 'array', bookSheets: true }).SheetNames;
      if (!names.includes('Vehicle') || !names.includes('Driver')) throw new Error('This does not look like the old "Otto Transport App" file: it has no "Vehicle" and "Driver" tabs.');
      const want = ['Vehicle', 'Driver', 'Maintenance', 'Tyre', 'Rebutton Bills', 'Battery'].filter(n => names.includes(n));
      const wb = X.read(buf, { type: 'array', sheets: want });
      const rows = n => wb.Sheets[n] ? X.utils.sheet_to_json(wb.Sheets[n], { defval: '', raw: true }) : [];
      U.old = { file: file.name, fileObj: file, names, targets: [
        { tab: 'Vehicles', from: 'Vehicle', rows: convVehicles(rows('Vehicle')) },
        { tab: 'Drivers', from: 'Driver', rows: convDrivers(rows('Driver')) },
        { tab: 'Vendors', from: 'Maintenance, Tyre, Rebutton Bills, Battery (vendor names)', rows: convVendors(rows),
          note: 'Many shops are spelt in several ways. Recommended: "Download to clean", merge the duplicates in Excel (delete the extra rows), then upload the file below into Vendors', clean: true },
      ] };
      drawOld();
    } catch (e) { body.innerHTML = '<div class="form-error">' + esc(e.message) + '</div>'; }
  }
  function drawOld() {
    const o = U.old, body = $('#oldBody');
    const later = o.names.filter(n => LATER[n]);
    body.innerHTML = '<p class="map-note">File: <b>' + esc(o.file) + '</b>. Copy the lists in this order; each one is checked first.</p><div class="app-tabs">' +
      o.targets.map((t, i) => '<div class="app-tab" id="ot' + i + '"><span class="tile-ico">' + icon(S.schema[t.tab].icon) + '</span><div class="what"><strong>' + esc(S.schema[t.tab].title) + ' - ' + fmtNum(t.rows.length) + ' rows</strong><small>From the old "' + esc(t.from) + '" tab' + (t.note ? '. ' + esc(t.note) : '') + '</small></div>' +
        (t.clean ? '<button class="btn" data-clean="' + i + '">' + icon('download') + 'Download to clean</button>' : '') +
        '<button class="btn" data-check="' + i + '">' + icon('search') + (t.clean ? 'Check as is' : 'Check') + '</button><div style="flex-basis:100%" id="otBox' + i + '"></div></div>').join('') +
      (o.names.includes('Trip Sheet') ? '<div class="app-tab" id="otTrips"><span class="tile-ico">' + icon('route') + '</span><div class="what"><strong>Trips - the old trip sheet</strong><small>From the old "Trip Sheet" tab. Copy Vehicles and Drivers first. Trips already in the app are skipped, so you can run this again later to bring in new AppSheet trips.</small></div>' +
        '<button class="btn" id="tripCheck">' + icon('search') + 'Check trips</button><div style="flex-basis:100%" id="tripBox"></div></div>' : '') +
      (o.names.includes('Maintenance') ? '<div class="app-tab" id="otMaint"><span class="tile-ico">' + icon('wrench') + '</span><div class="what"><strong>Maintenance - the old bills</strong><small>From the old "Maintenance" tab. Copy Vehicles and Vendors first (vendor names are matched by name). Bills already copied are skipped, so you can run this again later.</small></div>' +
        '<button class="btn" id="maintCheck">' + icon('search') + 'Check bills</button><div style="flex-basis:100%" id="maintBox"></div></div>' : '') +
      (o.names.includes('Cleaning') ? '<div class="app-tab" id="otChk"><span class="tile-ico">' + icon('sparkle') + '</span><div class="what"><strong>Daily checks - the old cleaning sheet</strong><small>From the old "Cleaning" tab: bus cleaned, uniform and alcohol status. Copy Vehicles and Drivers first (drivers are matched by name). Unticked = No / Fail. Rows already copied are skipped, so you can run this again later.</small></div>' +
        '<button class="btn" id="chkCheck">' + icon('search') + 'Check daily checks</button><div style="flex-basis:100%" id="chkBox"></div></div>' : '') +
      later.map(n => '<div class="app-tab later"><span class="tile-ico" style="background:var(--g-100);color:var(--g-500)">' + icon('clock') + '</span><div class="what"><strong>' + esc(n) + '</strong><small>' + esc(LATER[n]) + '</small></div></div>').join('') + '</div>';
    if ($('#tripCheck')) $('#tripCheck').onclick = () => { $('#tripCheck').hidden = true; checkOldTrips(); };
    if ($('#maintCheck')) $('#maintCheck').onclick = () => { $('#maintCheck').hidden = true; checkOldMaint(); };
    if ($('#chkCheck')) $('#chkCheck').onclick = () => { $('#chkCheck').hidden = true; checkOldChecks(); };
    body.querySelectorAll('[data-clean]').forEach(b => b.onclick = () => vendorCleanFile(o.targets[Number(b.dataset.clean)].rows));
    body.querySelectorAll('[data-check]').forEach(b => b.onclick = () => {
      const i = Number(b.dataset.check), t = o.targets[i];
      b.hidden = true;
      runCheck('otBox' + i, t.tab, t.rows, o.file + ' (' + t.from + ')', () => $('#ot' + i).classList.add('done'));
    });
  }
  // ------------------------------------------------------------ old trip sheet
  // Read only when asked (58,000+ rows). Sent to the Worker in parts of 5,000: first a check of every part, then the copy.
  const PART = 5000;
  async function checkOldTrips() {
    const box = $('#tripBox');
    box.innerHTML = '<div class="loading" style="padding:16px">' + icon('loader') + 'Reading the trip sheet...</div>';
    try {
      const X = await loadXlsx();
      const wb = X.read(await U.old.fileObj.arrayBuffer(), { type: 'array', sheets: ['Trip Sheet'] });
      const raw = X.utils.sheet_to_json(wb.Sheets['Trip Sheet'], { defval: '', raw: true });
      const stamp = v => { if (typeof v === 'number' && v > 20000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 16).replace('T', ' '); } return String(v || '').trim(); };
      let list = raw.map((r, i) => ({ __line: i + 2, Date: r['Date'], VehicleNo: String(r['Vehicle No'] || '').trim(), DriverName: String(r['Driver Name'] || '').trim(), Route: String(r['Route'] || '').trim(),
        StartKM: r['Starting KM'], EndKM: r['Closing KM'], RunKM: r['Total Running KM'], Passengers: r['Head Count'], OldID: String(r['Unique ID'] || ''), OldUser: String(r['Useremail'] || '').trim(), OldTime: stamp(r['Timestamp']) }))
        .filter(r => r.VehicleNo || r.Date !== '');
      // Oldest first, so the new trip IDs follow the dates. Exact repeats inside the file are dropped here.
      const dnum = v => typeof v === 'number' ? v : 0;
      list.sort((a, b) => (dnum(a.Date) - dnum(b.Date)) || ((Number(a.StartKM) || 0) - (Number(b.StartKM) || 0)));
      const seen = new Set(); let fileDup = 0;
      list = list.filter(r => { const k = [r.Date, r.VehicleNo.toUpperCase().replace(/\s+/g, ''), r.StartKM, r.EndKM].join('|'); if (seen.has(k)) { fileDup++; return false; } seen.add(k); return true; });
      U.trips = { list, fileDup, fileName: U.old.file + ' (Trip Sheet)' };
      const tot = { new: 0, dup: 0, error: 0, driverMatched: 0, driverText: 0 }, errors = [];
      const parts = Math.ceil(list.length / PART);
      for (let p = 0; p < parts; p++) {
        box.innerHTML = progress('Checking part ' + (p + 1) + ' of ' + parts + ' (' + fmtNum(raw.length) + ' rows in the file)', p / parts);
        const r = await api('/api/trips/import', { dryRun: true, rows: list.slice(p * PART, (p + 1) * PART) });
        Object.keys(tot).forEach(k => { tot[k] += r.counts[k] || 0; });
        errors.push(...r.errors);
      }
      U.trips.counts = tot;
      box.innerHTML = '<div class="counts" style="margin-top:12px"><div class="c-new"><b>' + fmtNum(tot.new) + '</b><span>New trips to copy</span></div><div><b>' + fmtNum(tot.dup) + '</b><span>Already in the app</span></div>' +
        '<div><b>' + fmtNum(fileDup) + '</b><span>Repeated in the file</span></div><div class="' + (tot.error ? 'c-error' : '') + '"><b>' + fmtNum(tot.error) + '</b><span>Cannot be copied</span></div></div>' +
        (tot.new ? '<p class="map-note" style="margin:12px 0 0">Drivers: <b>' + fmtNum(tot.driverMatched) + '</b> trips matched to the Driver master by name; <b>' + fmtNum(tot.driverText) + '</b> keep the name as typed in the old app (mostly drivers who have left). ' +
        'Missed km entries are not made for old trips. Repeated trips (same date, vehicle, start and end km) are copied once.</p>' : '') +
        (errors.length ? '<details style="margin-top:10px"><summary class="link">Show the rows that cannot be copied</summary><ul class="err-list" style="margin-top:8px">' + errors.slice(0, 50).map(e => '<li>Row ' + e.line + ': ' + esc(e.error) + '</li>').join('') + (errors.length > 50 ? '<li>... and ' + (errors.length - 50) + ' more</li>' : '') + '</ul></details>' : '') +
        (tot.new ? '<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-primary" id="tripCopy">' + icon('check') + 'Copy ' + fmtNum(tot.new) + ' trips</button><span class="muted" style="align-self:center;font-size:12.5px">Takes about a minute. Keep this page open until it says done.</span></div>'
          : '<p class="map-note" style="margin-top:12px"><b>Nothing new to copy.</b></p>');
      if ($('#tripCopy')) $('#tripCopy').onclick = copyOldTrips;
    } catch (e) { box.innerHTML = '<div class="form-error">' + esc(e.message) + '</div>'; $('#tripCheck').hidden = false; }
  }
  function progress(text, f) { return '<div style="padding:14px 0;display:grid;gap:8px"><span class="muted" style="display:flex;gap:8px;align-items:center">' + icon('loader', 'spin-i') + esc(text) + '</span><div class="bar"><i style="width:' + Math.round(f * 100) + '%"></i></div></div>'; }
  // ------------------------------------------------------------ old maintenance bills
  // Sent in parts like the trips. Bills already copied (same old Unique ID) are skipped, so this can be run again.
  async function checkOldMaint() {
    const box = $('#maintBox');
    box.innerHTML = '<div class="loading" style="padding:16px">' + icon('loader') + 'Reading the maintenance bills...</div>';
    try {
      const X = await loadXlsx();
      const wb = X.read(await U.old.fileObj.arrayBuffer(), { type: 'array', sheets: ['Maintenance'] });
      const raw = X.utils.sheet_to_json(wb.Sheets['Maintenance'], { defval: '', raw: true });
      const stamp = v => { if (typeof v === 'number' && v > 20000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 16).replace('T', ' '); } return String(v || '').trim(); };
      const list = raw.map((r, i) => ({ __line: i + 2, OldID: String(r['Unique ID'] ?? '').trim(), VehicleNo: String(r['Vehicle No'] ?? '').trim(), WorkLocation: r['Work Location'], BillDate: r['Bill Date'], BillNo: String(r['Bill No'] ?? ''),
        VendorName: r['Vendor Name'], Description: r['Particulars / Description'], Spare: r['Spares Cost'], Labour: r['Labour Cost'], Total: r['Total Amount'], Remarks: String(r['Remarks'] ?? ''), File: r['File Copy'],
        OldUser: String(r['Useremail'] || '').trim(), OldTime: stamp(r['Timestamp']) })).filter(r => r.OldID || r.Total !== '');
      // About 100 old bills (2020-21) have no bill date: they get the date of the bill above them in the old file (noted in Remarks).
      let prev = '';
      list.forEach(r => { if (typeof r.BillDate === 'number' && r.BillDate > 20000) prev = r.BillDate; else r.DateGuess = prev; });
      const dnum = v => typeof v === 'number' ? v : 99999;
      list.sort((a, b) => dnum(a.BillDate) - dnum(b.BillDate));
      U.maint = { list, fileName: U.old.file + ' (Maintenance)' };
      const tot = { new: 0, dup: 0, error: 0, dateGuessed: 0, common: 0, unknownVehicle: 0, vendorMatched: 0, vendorText: 0 }, errors = [];
      const parts = Math.ceil(list.length / PART);
      for (let p = 0; p < parts; p++) {
        box.innerHTML = progress('Checking part ' + (p + 1) + ' of ' + parts + ' (' + fmtNum(list.length) + ' bills in the file)', p / parts);
        const r = await api('/api/maint/import', { dryRun: true, rows: list.slice(p * PART, (p + 1) * PART) });
        Object.keys(tot).forEach(k => { tot[k] += r.counts[k] || 0; });
        errors.push(...r.errors);
      }
      box.innerHTML = '<div class="counts" style="margin-top:12px"><div class="c-new"><b>' + fmtNum(tot.new) + '</b><span>New bills to copy</span></div><div><b>' + fmtNum(tot.dup) + '</b><span>Already in the app</span></div>' +
        '<div class="' + (tot.error ? 'c-error' : '') + '"><b>' + fmtNum(tot.error) + '</b><span>Cannot be copied</span></div></div>' +
        (tot.new ? '<p class="map-note" style="margin:12px 0 0"><b>' + fmtNum(tot.common) + '</b> bills have several vehicles, words like "BUSES" or no vehicle: they are copied as common bills (ALL VEHICLES) and the old text is kept in Remarks. ' +
          '<b>' + fmtNum(tot.unknownVehicle) + '</b> bills are for vehicle numbers not in Vehicles: the number is kept as typed. ' +
          (tot.dateGuessed ? '<b>' + fmtNum(tot.dateGuessed) + '</b> old bills have no bill date: they get the date of the bill above them in the old file (noted in Remarks). ' : '') +
          'Vendors: <b>' + fmtNum(tot.vendorMatched) + '</b> bills matched to the Vendor master by name, <b>' + fmtNum(tot.vendorText) + '</b> keep the name as typed. Bill photos stay in AppSheet (the file name is kept).</p>' : '') +
        (errors.length ? '<details style="margin-top:10px"><summary class="link">Show the rows that cannot be copied</summary><ul class="err-list" style="margin-top:8px">' + errors.slice(0, 50).map(e => '<li>Row ' + e.line + ': ' + esc(e.error) + '</li>').join('') + (errors.length > 50 ? '<li>... and ' + (errors.length - 50) + ' more</li>' : '') + '</ul></details>' : '') +
        (tot.new ? '<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-primary" id="maintCopy">' + icon('check') + 'Copy ' + fmtNum(tot.new) + ' bills</button></div>'
          : '<p class="map-note" style="margin-top:12px"><b>Nothing new to copy.</b></p>');
      if ($('#maintCopy')) $('#maintCopy').onclick = copyOldMaint;
    } catch (e) { box.innerHTML = '<div class="form-error">' + esc(e.message) + '</div>'; $('#maintCheck').hidden = false; }
  }
  // ------------------------------------------------------------ old cleaning sheet -> daily checks
  async function checkOldChecks() {
    const box = $('#chkBox');
    box.innerHTML = '<div class="loading" style="padding:16px">' + icon('loader') + 'Reading the cleaning sheet...</div>';
    try {
      const X = await loadXlsx();
      const wb = X.read(await U.old.fileObj.arrayBuffer(), { type: 'array', sheets: ['Cleaning'] });
      const raw = X.utils.sheet_to_json(wb.Sheets['Cleaning'], { defval: '', raw: true });
      const stamp = v => { if (typeof v === 'number' && v > 20000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 16).replace('T', ' '); } return String(v || '').trim(); };
      const list = raw.map((r, i) => ({ __line: i + 2, OldID: String(r['Unique ID'] ?? '').trim(), Date: r['Date'], VehicleNo: String(r['Vehicle No'] ?? '').trim(), DriverName: String(r['Driver Name'] ?? '').trim(), Route: String(r['Route'] ?? ''),
        Cleaned: r['Cleanig Status'] ?? r['Cleaning Status'], Uniform: r['Uniform Status'], Alcohol: r['Alchocol Status'] ?? r['Alcohol Status'], Remarks: String(r['Remarks'] ?? ''), OldUser: String(r['Useremail'] || '').trim(), OldTime: stamp(r['Timestamp']) }))
        .filter(r => r.OldID || r.DriverName);
      const dnum = v => typeof v === 'number' ? v : 99999;
      list.sort((a, b) => dnum(a.Date) - dnum(b.Date));
      U.chk = { list, fileName: U.old.file + ' (Cleaning)' };
      const tot = { new: 0, dup: 0, error: 0, driverMatched: 0, driverText: 0, vehicleText: 0 }, errors = [];
      const parts = Math.ceil(list.length / PART);
      for (let p = 0; p < parts; p++) {
        box.innerHTML = progress('Checking part ' + (p + 1) + ' of ' + parts + ' (' + fmtNum(list.length) + ' rows in the file)', p / parts);
        const r = await api('/api/checks/import', { dryRun: true, rows: list.slice(p * PART, (p + 1) * PART) });
        Object.keys(tot).forEach(k => { tot[k] += r.counts[k] || 0; });
        errors.push(...r.errors);
      }
      box.innerHTML = '<div class="counts" style="margin-top:12px"><div class="c-new"><b>' + fmtNum(tot.new) + '</b><span>New checks to copy</span></div><div><b>' + fmtNum(tot.dup) + '</b><span>Already in the app</span></div>' +
        '<div class="' + (tot.error ? 'c-error' : '') + '"><b>' + fmtNum(tot.error) + '</b><span>Cannot be copied</span></div></div>' +
        (tot.new ? '<p class="map-note" style="margin:12px 0 0">Drivers: <b>' + fmtNum(tot.driverMatched) + '</b> rows matched to the Driver master by name, <b>' + fmtNum(tot.driverText) + '</b> keep the name as typed. ' +
          (tot.vehicleText ? '<b>' + fmtNum(tot.vehicleText) + '</b> rows have a vehicle number not in Vehicles (kept as typed). ' : '') + 'Unticked boxes are copied as No (cleaning, uniform) and Fail (alcohol). The verified-by signatures stay in AppSheet.</p>' : '') +
        (errors.length ? '<details style="margin-top:10px"><summary class="link">Show the rows that cannot be copied</summary><ul class="err-list" style="margin-top:8px">' + errors.slice(0, 50).map(e => '<li>Row ' + e.line + ': ' + esc(e.error) + '</li>').join('') + '</ul></details>' : '') +
        (tot.new ? '<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-primary" id="chkCopy">' + icon('check') + 'Copy ' + fmtNum(tot.new) + ' checks</button></div>' : '<p class="map-note" style="margin-top:12px"><b>Nothing new to copy.</b></p>');
      if ($('#chkCopy')) $('#chkCopy').onclick = copyOldChecks;
    } catch (e) { box.innerHTML = '<div class="form-error">' + esc(e.message) + '</div>'; $('#chkCheck').hidden = false; }
  }
  async function copyOldChecks() {
    const box = $('#chkBox'), list = U.chk.list, parts = Math.ceil(list.length / PART), batch = 'c' + Date.now();
    let saved = 0;
    try {
      for (let p = 0; p < parts; p++) {
        box.innerHTML = progress('Copying part ' + (p + 1) + ' of ' + parts + ' · ' + fmtNum(saved) + ' checks copied so far', p / parts);
        const r = await api('/api/checks/import', { rows: list.slice(p * PART, (p + 1) * PART), batch, final: p === parts - 1, fileName: U.chk.fileName });
        saved += r.saved || 0;
      }
      box.innerHTML = '<div class="counts" style="margin-top:12px"><div class="c-new"><b>' + fmtNum(saved) + '</b><span>Checks copied</span></div></div><p class="map-note" style="margin-top:10px">Done. See <a href="#/checks/list">Checks list</a> and <a href="#/checks/report">Cleaning & Alcohol report</a>.</p>';
      $('#otChk').classList.add('done');
      toast(fmtNum(saved) + ' old daily checks copied.');
    } catch (e) {
      box.innerHTML = '<div class="form-error">' + esc(e.message) + '\n' + fmtNum(saved) + ' checks were copied before the stop. Click "Check daily checks" again: rows already copied are skipped.</div>';
      $('#chkCheck').hidden = false;
    }
  }
  async function copyOldMaint() {
    const box = $('#maintBox'), list = U.maint.list, parts = Math.ceil(list.length / PART), batch = 'm' + Date.now();
    let saved = 0;
    try {
      for (let p = 0; p < parts; p++) {
        box.innerHTML = progress('Copying part ' + (p + 1) + ' of ' + parts + ' · ' + fmtNum(saved) + ' bills copied so far', p / parts);
        const r = await api('/api/maint/import', { rows: list.slice(p * PART, (p + 1) * PART), batch, final: p === parts - 1, fileName: U.maint.fileName });
        saved += r.saved || 0;
      }
      box.innerHTML = '<div class="counts" style="margin-top:12px"><div class="c-new"><b>' + fmtNum(saved) + '</b><span>Bills copied</span></div></div><p class="map-note" style="margin-top:10px">Done. See <a href="#/maintenance">Maintenance</a> and <a href="#/maintenance/summary">Maintenance cost</a>.</p>';
      $('#otMaint').classList.add('done');
      toast(fmtNum(saved) + ' old bills copied.');
      try { const r = await api('/api/data'); S.imports = r.imports || []; } catch (e) { /* the log refreshes on the next visit */ }
    } catch (e) {
      box.innerHTML = '<div class="form-error">' + esc(e.message) + '\n' + fmtNum(saved) + ' bills were copied before the stop. Click "Check bills" again: bills already copied are skipped.</div>';
      $('#maintCheck').hidden = false;
    }
  }
  async function copyOldTrips() {
    const box = $('#tripBox'), list = U.trips.list, parts = Math.ceil(list.length / PART), batch = 'b' + Date.now();
    let saved = 0;
    try {
      for (let p = 0; p < parts; p++) {
        box.innerHTML = progress('Copying part ' + (p + 1) + ' of ' + parts + ' · ' + fmtNum(saved) + ' trips copied so far', p / parts);
        const r = await api('/api/trips/import', { rows: list.slice(p * PART, (p + 1) * PART), batch, final: p === parts - 1, fileName: U.trips.fileName });
        saved += r.saved || 0;
      }
      box.innerHTML = '<div class="counts" style="margin-top:12px"><div class="c-new"><b>' + fmtNum(saved) + '</b><span>Trips copied</span></div></div><p class="map-note" style="margin-top:10px">Done. See <a href="#/trips">Trips</a> and <a href="#/trips/running">Running km</a>.</p>';
      $('#otTrips').classList.add('done');
      toast(fmtNum(saved) + ' old trips copied.');
      try { const r = await api('/api/data'); S.imports = r.imports || []; } catch (e) { /* the log refreshes on the next visit */ }
    } catch (e) {
      box.innerHTML = '<div class="form-error">' + esc(e.message) + '\n' + fmtNum(saved) + ' trips were copied before the stop. Click "Check trips" again: trips already copied are skipped.</div>';
      $('#tripCheck').hidden = false;
    }
  }

  // ------------------------------------------------------------ old fuel / maintenance records (Excel)
  // Mari's own old files: filled into a template, checked, then saved in parts of 5,000. Rows already in the app are skipped.
  const ENTRY = {
    Fuel: { title: 'Fuel entries', icon: 'fuel', api: '/api/fuel/import', go: '#/fuel', cols: [
      ['Date', 'Date', true, 'Date of the filling, e.g. 31-12-2025'],
      ['VehicleNo', 'Vehicle number', true, 'As in Masters > Vehicles, e.g. TN87A5347', ['vehicleno', 'vehicle']],
      ['ProductName', 'Product', true, 'As in Masters > Fuel Products, e.g. DIESEL, PETROL, COOLANT OIL', ['fuel', 'fueltype', 'producttype', 'productname']],
      ['BunkName', 'Bunk', true, 'Bunk name. A name not in Fuel Bunks is kept as typed', ['bunkname', 'fuelbunk']],
      ['OdometerKM', 'Odometer km', false, 'Needed for KMPL (Diesel / Petrol). Optional for oils', ['odometer', 'odo', 'odometerreading', 'kmreading', 'km', 'meterreading', 'closingkm']],
      ['Litres', 'Quantity', true, 'Litres (or the product unit)', ['litres', 'liters', 'litre', 'qty', 'ltrs', 'ltr', 'quantity']],
      ['Rate', 'Rate', false, 'Rate per litre. Empty = amount / quantity, or the price list rate on that date', ['rateperlitre', 'price']],
      ['Amount', 'Amount', false, 'Empty = quantity x rate', ['value', 'totalamount']],
      ['DriverName', 'Driver name', false, 'Matched to Drivers by name; other names are kept as typed', ['driver']],
      ['Remarks', 'Remarks', false, '']],
      note: c => (c.bunkText ? '<b>' + fmtNum(c.bunkText) + '</b> rows have a bunk not in Fuel Bunks: the name is kept as typed. ' : '') + (c.driverText ? '<b>' + fmtNum(c.driverText) + '</b> rows keep the driver name as typed. ' : '') +
        (c.rateFromList ? '<b>' + fmtNum(c.rateFromList) + '</b> rows had no rate or amount: the price list rate was used. ' : '') + 'KMPL is worked out for every vehicle after the upload.' },
    Maintenance: { title: 'Maintenance bills', icon: 'wrench', api: '/api/maint/import', extra: { source: 'Excel' }, go: '#/maintenance', cols: [
      ['Date', 'Date', true, 'Date of the work or bill, e.g. 31-12-2025'],
      ['VehicleNo', 'Vehicle number', true, 'As in Masters > Vehicles, or ALL for a common bill. Several numbers in one cell = common bill', ['vehicle', 'vehicleno']],
      ['WorkLocation', 'Work done at', false, 'Internal / External / Showroom'],
      ['BillNo', 'Bill number', false, '', ['billno']],
      ['BillDate', 'Bill date', false, ''],
      ['VendorName', 'Vendor', true, 'Matched to Vendors by name; other names are kept as typed', ['vendorname', 'supplier']],
      ['Description', 'Description', true, 'What was done', ['particulars', 'work']],
      ['Spare', 'Spare amount', false, '', ['spare', 'spares', 'sparecost', 'sparescost']],
      ['Labour', 'Labour amount', false, '', ['labour', 'labor', 'labourcost']],
      ['Total', 'Bill total', true, 'Empty = spare + labour', ['total', 'totalamount', 'amount']],
      ['OdometerKM', 'Odometer km', false, '', ['odometer', 'odo', 'odometerreading', 'kmreading', 'km']],
      ['Remarks', 'Remarks', false, '']],
      note: c => (c.common ? '<b>' + fmtNum(c.common) + '</b> bills are common bills (ALL VEHICLES). ' : '') + (c.unknownVehicle ? '<b>' + fmtNum(c.unknownVehicle) + '</b> bills are for vehicle numbers not in Vehicles: the number is kept as typed. ' : '') +
        'Vendors: <b>' + fmtNum(c.vendorMatched || 0) + '</b> matched to the Vendor master, <b>' + fmtNum(c.vendorText || 0) + '</b> keep the name as typed. A bill with the same date, vehicle, bill number, vendor and total as a saved one is skipped.' },
  };
  function entryCard() {
    const e = ENTRY[U.entry];
    return '<div class="card card-pad" id="entryCard"><h3 class="sec-title">' + icon('upload') + 'Upload old Fuel or Maintenance records<small>From your own Excel files; rows already in the app are skipped</small></h3>' +
      '<div class="up-form" style="margin-bottom:14px"><div class="seg" id="entryPick">' + Object.keys(ENTRY).map(k => '<button type="button" data-e="' + k + '" class="' + (k === U.entry ? 'on' : '') + '">' + icon(ENTRY[k].icon) + esc(ENTRY[k].title) + '</button>').join('') + '</div>' +
      '<button class="btn" id="entryTpl">' + icon('download') + 'Download template</button></div>' +
      '<div class="map-note">Copy your old rows into the template (keep the headings). Required: ' + e.cols.filter(c => c[2]).map(c => '<b>' + esc(c[1]) + '</b>').join(', ') + '. The "How to fill" sheet explains each column.</div>' +
      '<div class="up-form" style="margin-top:12px"><label class="drop" id="entryDrop">' + icon('upload') + '<div><b>Choose the filled ' + esc(e.title.toLowerCase()) + ' file</b><br><small>.xlsx, .xls or .csv - first sheet is read</small></div><input type="file" id="entryFile" accept=".xlsx,.xls,.csv" hidden></label></div>' +
      '<div id="entryBody" style="margin-top:16px"></div></div>';
  }
  function wireEntry() {
    document.querySelectorAll('#entryPick [data-e]').forEach(b => b.onclick = () => { U.entry = b.dataset.e; U.entryRows = null; $('#entryCard').outerHTML = entryCard(); wireEntry(); });
    $('#entryTpl').onclick = entryTemplate;
    wireDrop('entryDrop', 'entryFile', readEntryFile);
  }
  async function entryTemplate() {
    try {
      const X = await loadXlsx(), e = ENTRY[U.entry];
      const head = e.cols.map(c => c[1] + (c[2] ? ' *' : ''));
      const ws = X.utils.aoa_to_sheet([head]);
      ws['!cols'] = head.map(h => ({ wch: Math.max(14, h.length + 4) }));
      head.forEach((h, i) => { ws[X.utils.encode_cell({ r: 0, c: i })].s = { font: { bold: true, color: { rgb: '0B2014' } }, fill: { fgColor: { rgb: 'F8A51A' } } }; });
      const hs = X.utils.aoa_to_sheet([['Column', 'Required', 'What to fill']].concat(e.cols.map(c => [c[1], c[2] ? 'Yes' : '', c[3]])));
      hs['!cols'] = [{ wch: 22 }, { wch: 10 }, { wch: 90 }];
      ['A1', 'B1', 'C1'].forEach(a => { hs[a].s = { font: { bold: true, color: { rgb: '0B2014' } }, fill: { fgColor: { rgb: 'F8A51A' } } }; });
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, ws, e.title.slice(0, 30));
      X.utils.book_append_sheet(wb, hs, 'How to fill');
      X.writeFile(wb, e.title + ' - upload template.xlsx');
    } catch (err) { toast(err.message, true); }
  }
  async function readEntryFile(file) {
    const box = $('#entryBody'), e = ENTRY[U.entry];
    box.innerHTML = '<div class="loading" style="padding:20px">' + icon('loader') + 'Reading ' + esc(file.name) + '...</div>';
    try {
      const X = await loadXlsx(), wb = X.read(await file.arrayBuffer(), { type: 'array' });
      const grid = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: true, blankrows: false });
      const match = h => { const v = norm(h); if (!v) return null; return e.cols.find(c => norm(c[1]) === v || norm(c[0]) === v || (c[4] || []).includes(v)) || null; };
      const hr = grid.findIndex(r => r.filter(x => match(x)).length >= 3);
      if (hr < 0) throw new Error('The column headings were not found in the first sheet. Download the template and keep its headings.');
      const map = grid[hr].map(match);
      const missing = e.cols.filter(c => c[2] && !map.includes(c) && !(c[0] === 'Total' && map.some(m => m && (m[0] === 'Spare' || m[0] === 'Labour')))).map(c => c[1]);
      if (missing.length) throw new Error('Required column(s) missing: ' + missing.join(', ') + '.');
      const rows = [];
      for (let r = hr + 1; r < grid.length; r++) {
        const o = { __line: r + 1 }; let any = false;
        map.forEach((c, i) => { if (c && String(grid[r][i]).trim() !== '') { o[c[0]] = grid[r][i]; any = true; } });
        if (any) rows.push(o);
      }
      if (!rows.length) throw new Error('The file has headings but no rows.');
      U.entryRows = { kind: U.entry, rows, fileName: file.name };
      const parts = Math.ceil(rows.length / PART), tot = {}, errors = [];
      for (let p = 0; p < parts; p++) {
        box.innerHTML = progress('Checking part ' + (p + 1) + ' of ' + parts + ' (' + fmtNum(rows.length) + ' rows in the file)', p / parts);
        const r = await api(e.api, Object.assign({ dryRun: true, rows: rows.slice(p * PART, (p + 1) * PART) }, e.extra || {}));
        Object.entries(r.counts).forEach(([k, v]) => { tot[k] = (tot[k] || 0) + v; });
        errors.push(...r.errors);
      }
      const todo = (tot.new || 0) + (tot.update || 0);
      box.innerHTML = '<div class="counts"><div class="c-new"><b>' + fmtNum(tot.new || 0) + '</b><span>New rows to save</span></div>' + (tot.update !== undefined ? '<div class="c-update"><b>' + fmtNum(tot.update) + '</b><span>Saved rows to fill in</span></div>' : '') + '<div><b>' + fmtNum(tot.dup || 0) + '</b><span>Already the same</span></div>' +
        '<div class="' + (tot.error ? 'c-error' : '') + '"><b>' + fmtNum(tot.error || 0) + '</b><span>Cannot be saved</span></div></div>' +
        (tot.update ? '<p class="map-note" style="margin:12px 0 0"><b>' + fmtNum(tot.update) + '</b> rows are already saved (same vehicle, date, product and quantity) from an earlier upload: their odometer, and an empty driver or remarks, are filled in from this file. KMPL is worked out again.</p>' : '') +
        (tot.new ? '<p class="map-note" style="margin:12px 0 0">' + e.note(tot) + '</p>' : '') +
        (errors.length ? '<h4 style="margin:16px 0 8px;font-size:13px">Rows with problems' + (errors.length > 50 ? ' (first 50 of ' + errors.length + ')' : '') + '</h4><div class="table-wrap"><table class="grid"><thead><tr><th class="num">Row in file</th><th>Problem</th></tr></thead><tbody>' +
          errors.slice(0, 50).map(x => '<tr><td class="num">' + x.line + '</td><td>' + esc(x.error) + '</td></tr>').join('') + '</tbody></table></div>' : '') +
        '<div class="up-form" style="margin-top:14px">' + (todo ? '<button class="btn btn-primary" id="entryGo">' + icon('check') + 'Save ' + [tot.new ? fmtNum(tot.new) + ' new' : '', tot.update ? fmtNum(tot.update) + ' updates' : ''].filter(Boolean).join(' + ') + ' to ' + esc(e.title) + '</button>' : '<span class="pill good">Nothing new to save</span>') +
        (tot.error ? '<span class="muted" style="font-size:13px">Rows with problems are skipped. Fix them in the file and upload it again (saved rows are not doubled).</span>' : '') + '</div>';
      if ($('#entryGo')) $('#entryGo').onclick = saveEntryFile;
    } catch (err) { box.innerHTML = '<div class="form-error">' + esc(err.message) + '</div>'; }
  }
  async function saveEntryFile() {
    const box = $('#entryBody'), d = U.entryRows, e = ENTRY[d.kind], parts = Math.ceil(d.rows.length / PART), batch = 'e' + Date.now();
    let saved = 0, updated = 0;
    try {
      for (let p = 0; p < parts; p++) {
        box.innerHTML = progress('Saving part ' + (p + 1) + ' of ' + parts + ' · ' + fmtNum(saved + updated) + ' rows saved so far', p / parts);
        const r = await api(e.api, Object.assign({ rows: d.rows.slice(p * PART, (p + 1) * PART), batch, final: p === parts - 1, fileName: d.fileName }, e.extra || {}));
        saved += r.saved || 0; updated += r.updated || 0;
      }
      box.innerHTML = '<div class="counts"><div class="c-new"><b>' + fmtNum(saved) + '</b><span>New rows saved</span></div>' + (updated ? '<div class="c-update"><b>' + fmtNum(updated) + '</b><span>Rows filled in</span></div>' : '') + '</div><p class="map-note" style="margin-top:10px">Done. <a href="' + e.go + '">Open ' + esc(e.title) + '</a></p>';
      toast(fmtNum(saved) + ' ' + e.title.toLowerCase() + ' saved.');
      await refreshLog();
    } catch (err) {
      box.innerHTML = '<div class="form-error">' + esc(err.message) + '\n' + fmtNum(saved) + ' rows were saved before the stop. Choose the file again: saved rows are skipped.</div>';
    }
  }

  // "BUS - EICHER" -> Bus + EICHER; "GV - AL DOST" -> Goods Vehicle + ASHOK LEYLAND DOST; "BIKE - SHINE" -> Two Wheeler.
  const TYPE_MAP = { BUS: 'Bus', CAR: 'Car', GV: 'Goods Vehicle', BIKE: 'Two Wheeler' };
  function convVehicles(list) {
    return list.map((r, i) => ({ r, line: i + 2 })).filter(x => { const no = up(x.r['Vehicle No']); return no && !/^ALL\b/.test(no); }).map(({ r, line }) => {
      const t = up(r['Type of Vehicle']), m = t.match(/^([A-Z]+)\s*-\s*(.*)$/);
      let type = 'Other', make = t;
      if (m && TYPE_MAP[m[1]]) { type = TYPE_MAP[m[1]]; make = m[2]; }
      else if (TYPE_MAP[t]) { type = TYPE_MAP[t]; make = ''; }
      make = make.replace(/^AL\b/, 'ASHOK LEYLAND');
      const km = Number(String(r['Current KM']).replace(/,/g, ''));
      return { __line: line, VehicleNo: up(r['Vehicle No']).replace(/\s+/g, ''), VehicleType: type, MakeModel: make, OpeningKM: km > 0 ? Math.round(km) : '', Active: 'Yes' };
    });
  }
  function convDrivers(list) {
    return list.map((r, i) => ({ r, line: i + 2 })).filter(x => up(x.r['Driver Name']) || up(x.r['Employee ID'])).map(({ r, line }) => {
      const cat = up(r['License Category']);
      return { __line: line, EmployeeID: up(r['Employee ID']), DriverName: up(r['Driver Name']), LicenceNo: up(r['License No']),
        LicenceType: /HEAVY|HTV|HGV|TRANS/.test(cat) ? 'Heavy' : /LMV|LIGHT/.test(cat) ? 'Light (LMV)' : /MC|TWO|BIKE/.test(cat) ? 'Two Wheeler' : cat ? 'Other' : '',
        LicenceExpiry: r['License Expiry Date'], StayType: /HOSTEL/.test(up(r.Type)) ? 'Hostel' : up(r.Type) ? 'Dayscholar' : '', Active: 'Yes' };
    });
  }
  function convVendors(rows) {
    const map = new Map();
    const add = (r, use) => {
      const n = up(r['Vendor Name']); if (!n || n.length < 2) return;
      const k = n.replace(/[^A-Z0-9]/g, ''), v = map.get(k) || { name: n, uses: new Set(), bills: 0, last: '' };
      const d = TM.fmtDate(isoOf(r['Bill Date'] || r['Bill date']));
      v.uses.add(use); v.bills++; if (d && (!v.last || d.split('-').reverse().join('') > v.last.split('-').reverse().join(''))) v.last = d;
      map.set(k, v);
    };
    rows('Maintenance').forEach(r => add(r, 'Maintenance'));
    rows('Tyre').forEach(r => add(r, 'Tyres'));
    rows('Rebutton Bills').forEach(r => add(r, 'Tyres'));
    rows('Battery').forEach(r => add(r, 'Batteries'));
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name)).map((v, i) => ({ __line: i + 2, VendorName: v.name, UsedFor: ['Maintenance', 'Tyres', 'Batteries'].filter(u => v.uses.has(u)).join(', '), Active: 'Yes', _bills: v.bills, _last: v.last }));
  }
  // Excel serial or dd/mm/yyyy text -> yyyy-mm-dd (only for the "last bill" column of the clean-up file).
  function isoOf(v) {
    if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
    const m = String(v || '').match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
    return m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : '';
  }
  // The old vendor names have many spellings of the same shop. This file lets Mari merge them in Excel first,
  // then upload the cleaned file with "Upload an Excel file into a list" > Vendors.
  async function vendorCleanFile(list) {
    try {
      const X = await loadXlsx();
      const head = ['Vendor / supplier name', 'Used for', 'Bills in old app', 'Last bill date'];
      const ws = X.utils.aoa_to_sheet([head].concat(list.map(v => [v.VendorName, v.UsedFor, v._bills, v._last])));
      ws['!cols'] = [{ wch: 55 }, { wch: 28 }, { wch: 16 }, { wch: 16 }];
      head.forEach((h, i) => { ws[X.utils.encode_cell({ r: 0, c: i })].s = { font: { bold: true, color: { rgb: '0B2014' } }, fill: { fgColor: { rgb: 'F8A51A' } } }; });
      const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Vendors');
      X.writeFile(wb, 'Vendors from old app - to clean ' + todayIso() + '.xlsx');
    } catch (e) { toast(e.message, true); }
  }
})();
