/* Vehicle documents (FC, permit, insurance, road tax, pollution...) with expiry alerts (Phase 4).
   A renewal is a new entry; the current document of a vehicle and type is the one with the latest expiry. */
(function () {
  'use strict';
  const TM = window.TM;
  const { api, S, $, esc, icon, toast, dialog, setTitle, fmtDate, todayIso, isAdmin, isSuper, canView, loadXlsx, expiryPill, daysTo } = TM;

  const TYPES = ['FC', 'Permit', 'Insurance', 'Road Tax', 'Pollution (PUC)', 'Other'];
  const MAIN = TYPES.slice(0, 5);
  const D = { view: 'overview', q: '', vtype: '', status: '', page: 1, allAlerts: false };
  const canAdd = () => isAdmin() || (S.user.Screens || []).includes('Documents');
  const docs = () => S.data.Documents || [];
  const vehicles = () => (S.data.Vehicles || []);
  const vehOf = id => vehicles().find(v => v.VehicleID === id);

  TM.pages.documents = function () { if (!canView() && !canAdd()) { location.hash = '#/home'; return; } renderDocs(); };
  TM.pages.alerts = function () { if (!canView() && !canAdd()) { location.hash = '#/home'; return; } renderAlerts(); };

  // ------------------------------------------------------------ documents page
  function renderDocs() {
    setTitle('Vehicle Documents', 'Maintenance and Assets');
    $('#content').innerHTML = '<div class="seg page-tabs">' + [['overview', 'Overview', 'sheet'], ['list', 'All documents', 'file']].map(t => '<button type="button" data-v="' + t[0] + '" class="' + (D.view === t[0] ? 'on' : '') + '">' + icon(t[2]) + t[1] + '</button>').join('') + '</div>' +
      '<div class="card"><div class="toolbar"><label class="search input-icon"><span data-icon="search"></span><input class="input" id="dq" placeholder="Search vehicle, document no" value="' + esc(D.q) + '"></label>' +
      '<select id="dType"><option value="">All vehicle types</option>' + ['Bus', 'Car', 'Goods Vehicle', 'Two Wheeler', 'Other'].map(t => '<option' + (D.vtype === t ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>' +
      (D.view === 'list' ? '<select id="dStatus">' + [['', 'Current documents'], ['due', 'Expired or due soon'], ['history', 'All, with old (renewed) ones']].map(o => '<option value="' + o[0] + '"' + (D.status === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' : '') +
      '<span class="grow"></span>' + (isSuper() ? '<button class="btn" id="dXl">' + icon('download') + 'Excel</button>' : '') + (canAdd() ? '<button class="btn btn-primary" id="dAdd">' + icon('plus') + 'Add document</button>' : '') +
      '</div><div id="dBody"></div></div>';
    TM.hydrate($('#content'));
    document.querySelectorAll('.page-tabs [data-v]').forEach(b => b.onclick = () => { D.view = b.dataset.v; D.page = 1; renderDocs(); });
    $('#dq').oninput = e => { D.q = e.target.value; D.page = 1; draw(); };
    $('#dType').onchange = e => { D.vtype = e.target.value; D.page = 1; draw(); };
    if ($('#dStatus')) $('#dStatus').onchange = e => { D.status = e.target.value; D.page = 1; draw(); };
    if ($('#dAdd')) $('#dAdd').onclick = () => editor(null);
    if ($('#dXl')) $('#dXl').onclick = download;
    draw();
  }
  const words = () => D.q.toLowerCase().split(/\s+/).filter(Boolean);
  function vehList() {
    const w = words();
    return vehicles().filter(v => v.Active !== 'No' && (!D.vtype || v.VehicleType === D.vtype) && (!w.length || w.every(x => (v.VehicleNo + ' ' + v.MakeModel).toLowerCase().includes(x))))
      .sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo));
  }
  function draw() { if (D.view === 'overview') drawOverview(); else drawList(); }
  // One row per active vehicle, one column per document type: the current document's expiry.
  function drawOverview() {
    const box = $('#dBody'), cur = new Map();
    TM.currentDocs().forEach(d => cur.set(d.VehicleID + '|' + d.DocType, d));
    const vs = vehList(), per = 10, pages = Math.max(1, Math.ceil(vs.length / per));
    D.page = Math.min(D.page, pages);
    const page = vs.slice((D.page - 1) * per, D.page * per);
    const missing = vs.reduce((n, v) => n + MAIN.filter(t => !cur.has(v.VehicleID + '|' + t)).length, 0);
    box.innerHTML = '<div class="sum-bar"><span><b>' + docs().length + '</b> documents saved</span><span><b>' + TM.docAlerts().filter(x => x.n < 0).length + '</b> expired</span><span><b>' + TM.docAlerts().filter(x => x.n >= 0).length + '</b> due in ' + TM.alertDays().yellow + ' days</span><span class="muted">' + missing + ' empty boxes below = not entered yet</span></div>' +
      (vs.length ? '<div class="table-wrap"><table class="grid cards doc-grid"><thead><tr><th>Vehicle</th>' + MAIN.map(t => '<th>' + esc(t) + '</th>').join('') + '</tr></thead><tbody>' +
        page.map(v => '<tr><td class="key-cell">' + esc(v.VehicleNo) + '<br><small class="muted">' + esc(v.VehicleType) + '</small></td>' + MAIN.map(t => {
          const d = cur.get(v.VehicleID + '|' + t);
          return '<td>' + (d ? '<button type="button" class="cell-btn" data-doc="' + esc(d.DocID) + '">' + expiryPill(d.ExpiryDate) + (d.FileKey ? ' ' + icon('file', 'mini') : '') + '</button>'
            : (canAdd() ? '<button type="button" class="cell-btn add" data-add="' + esc(v.VehicleID) + '|' + esc(t) + '">' + icon('plus', 'mini') + 'Add</button>' : '<span class="muted">-</span>')) + '</td>';
        }).join('') + '</tr>').join('') + '</tbody></table></div>' + TM.pager(D.page, pages, vs.length, vs.length)
        : '<div class="empty">' + icon('bus') + '<p>No vehicles match.</p></div>');
    wireBody(box);
  }
  function listRows() {
    const w = words(), latest = new Set(TM.currentDocs().map(d => d.DocID)), lim = TM.alertDays().yellow;
    return docs().filter(d => {
      const v = vehOf(d.VehicleID);
      if (D.vtype && (!v || v.VehicleType !== D.vtype)) return false;
      if (D.status !== 'history' && !latest.has(d.DocID)) return false;
      if (D.status === 'due') { const n = daysTo(d.ExpiryDate); if (n === null || n > lim) return false; }
      return !w.length || w.every(x => (d.VehicleNo + ' ' + d.DocType + ' ' + d.DocNo + ' ' + d.Remarks).toLowerCase().includes(x));
    }).sort((a, b) => String(a.ExpiryDate).localeCompare(String(b.ExpiryDate)));
  }
  function drawList() {
    const box = $('#dBody'), rows = listRows(), latest = new Set(TM.currentDocs().map(d => d.DocID));
    const per = 10, pages = Math.max(1, Math.ceil(rows.length / per)); D.page = Math.min(D.page, pages);
    box.innerHTML = rows.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Vehicle</th><th>Document</th><th>Number</th><th>Issued</th><th>Expiry</th><th>Copy</th><th>Remarks</th><th>ID</th></tr></thead><tbody>' +
      rows.slice((D.page - 1) * per, D.page * per).map(d => '<tr class="click" data-doc="' + esc(d.DocID) + '"><td class="key-cell">' + esc(d.VehicleNo) + '</td><td>' + esc(d.DocType) + '</td><td>' + esc(d.DocNo || '-') + '</td><td>' + esc(fmtDate(d.IssueDate) || '-') + '</td>' +
        '<td>' + (latest.has(d.DocID) ? expiryPill(d.ExpiryDate) : '<span class="pill muted" title="A newer document of this type is saved">Renewed · ' + esc(fmtDate(d.ExpiryDate)) + '</span>') + '</td>' +
        '<td>' + (d.FileKey ? '<button type="button" class="btn btn-sm" data-open="' + esc(d.FileKey) + '">' + icon('file') + 'Open</button>' : '<span class="muted">-</span>') + '</td><td>' + esc(d.Remarks || '') + '</td><td class="id-cell">' + esc(d.DocID) + '</td></tr>').join('') +
      '</tbody></table></div>' + TM.pager(D.page, pages, rows.length, docs().length)
      : '<div class="empty">' + icon('file') + '<p>' + (docs().length ? 'No documents match.' : 'No documents yet.' + (canAdd() ? ' Click "Add document".' : '')) + '</p></div>';
    wireBody(box);
  }
  function wireBody(box) {
    TM.labelCells(box);
    box.querySelectorAll('[data-page]').forEach(b => b.onclick = () => { D.page = Number(b.dataset.page); draw(); });
    box.querySelectorAll('[data-open]').forEach(b => b.onclick = e => { e.stopPropagation(); TM.openFile(b.dataset.open); });
    box.querySelectorAll('[data-doc]').forEach(b => b.onclick = () => { const d = docs().find(x => x.DocID === b.dataset.doc); if (d) editor(d); });
    box.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const [vid, t] = b.dataset.add.split('|'); editor(null, { VehicleID: vid, DocType: t }); });
  }

  // ------------------------------------------------------------ add / view / edit
  function editor(doc, preset) {
    const isNew = !doc, edit = isNew ? canAdd() : isAdmin(), k = doc || preset || {};
    const latest = doc && TM.currentDocs().some(x => x.DocID === doc.DocID);
    const d = TM.drawer('Vehicle document' + (doc ? ' · ' + doc.DocID : ''), isNew ? 'Add document' : doc.VehicleNo + ' · ' + doc.DocType);
    const vs = vehicles().filter(v => v.Active !== 'No' || v.VehicleID === k.VehicleID).sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo));
    const dis = edit ? '' : ' disabled';
    d.form.innerHTML = (edit ? '' : '<div class="readonly-note">' + icon('lock') + 'View only. ' + (isNew ? '' : 'Admins can change a saved document; use "Renew" for a new one.') + '</div>') +
      '<label class="field"><span>Vehicle<i class="req">*</i></span><select class="input" name="VehicleID"' + dis + '><option value="">Choose vehicle</option>' + vs.map(v => '<option value="' + esc(v.VehicleID) + '"' + (k.VehicleID === v.VehicleID ? ' selected' : '') + '>' + esc(v.VehicleNo) + ' · ' + esc(v.VehicleType) + '</option>').join('') + '</select></label>' +
      '<div class="field"><span>Document type<i class="req">*</i></span><div class="seg" id="dtSeg">' + TYPES.map(t => '<button type="button" data-t="' + esc(t) + '" class="' + (k.DocType === t ? 'on' : '') + '"' + dis + '>' + esc(t) + '</button>').join('') + '</div></div>' +
      '<label class="field"><span>Document number</span><input class="input" name="DocNo" value="' + esc(k.DocNo || '') + '" placeholder="e.g. policy or permit number" style="text-transform:uppercase"' + dis + '></label>' +
      '<div class="grid-2 tight"><label class="field"><span>Issue / start date</span><input class="input" type="date" name="IssueDate" value="' + esc(k.IssueDate || '') + '"' + dis + '></label>' +
      '<label class="field"><span>Valid up to (expiry)<i class="req">*</i></span><input class="input" type="date" name="ExpiryDate" value="' + esc(k.ExpiryDate || '') + '"' + dis + '></label></div>' +
      '<div id="dFile"></div>' +
      '<label class="field"><span>Remarks</span><input class="input" name="Remarks" value="' + esc(k.Remarks || '') + '" placeholder="Optional"' + dis + '></label>' +
      (doc ? '<div class="audit"><span>Status: ' + (latest ? expiryPill(doc.ExpiryDate) : 'renewed (a newer one is saved)') + '</span><span>Entered by ' + esc(doc.CreatedBy || '-') + (doc.CreatedAt ? ' on ' + esc(doc.CreatedAt) : '') + '</span>' + (doc.UpdatedAt ? '<span>Last changed by ' + esc(doc.UpdatedBy) + ' on ' + esc(doc.UpdatedAt) + '</span>' : '') + '</div>' : '') +
      '<div class="form-error" id="dErr" hidden></div>';
    const f = d.form;
    let type = k.DocType || '';
    f.querySelectorAll('#dtSeg button').forEach(b => b.onclick = () => { type = b.dataset.t; f.querySelectorAll('#dtSeg button').forEach(x => x.classList.toggle('on', x === b)); });
    TM.searchSelect(f.VehicleID, 'Search vehicle');
    let file = null;
    if (edit) { file = TM.fileField('doc', { key: k.FileKey, name: k.FileName }, 'Copy of the document'); $('#dFile').appendChild(file.el); }
    else if (k.FileKey) $('#dFile').innerHTML = '<div class="field"><span>Copy of the document</span><div><button type="button" class="btn btn-sm" id="dOpen">' + icon('file') + esc(k.FileName || 'Open copy') + '</button></div></div>';
    if ($('#dOpen')) $('#dOpen').onclick = () => TM.openFile(k.FileKey);
    f.DocNo.addEventListener('input', () => { f.DocNo.value = f.DocNo.value.toUpperCase(); });
    d.foot.innerHTML = (doc && isAdmin() ? '<button class="btn btn-ghost btn-danger" type="button" id="dDel">' + icon('x') + 'Delete</button>' : '') +
      (doc && latest && canAdd() ? '<button class="btn" type="button" id="dRenew">' + icon('refresh') + 'Renew</button>' : '') +
      '<span class="grow"></span><button class="btn" type="button" id="dCancel">' + (edit ? 'Cancel' : 'Close') + '</button>' + (edit ? '<button class="btn btn-primary" type="button" id="dSave">' + icon('check') + (isNew ? 'Save' : 'Save changes') + '</button>' : '');
    $('#dCancel').onclick = d.close;
    if ($('#dRenew')) $('#dRenew').onclick = () => editor(null, { VehicleID: doc.VehicleID, DocType: doc.DocType, DocNo: doc.DocNo });
    const go = async confirm => {
      const err = $('#dErr'); err.hidden = true;
      const fs = file ? file.get() : { key: k.FileKey || '', name: k.FileName || '' };
      const row = { VehicleID: f.VehicleID.value, DocType: type, DocNo: f.DocNo.value, IssueDate: f.IssueDate.value, ExpiryDate: f.ExpiryDate.value, FileKey: fs.key, FileName: fs.name, Remarks: f.Remarks.value };
      if (doc) row.DocID = doc.DocID;
      const miss = [['VehicleID', 'vehicle'], ['DocType', 'document type'], ['ExpiryDate', 'expiry date']].filter(x => !row[x[0]]).map(x => x[1]);
      if (miss.length) { err.textContent = 'Please fill in: ' + miss.join(', ') + '.'; err.hidden = false; return; }
      const b = $('#dSave'); b.disabled = true;
      try { const r = await api('/api/docs/save', { row, confirm }); S.data.Documents = r.rows; d.close(); toast('Saved ' + r.id + '.'); refresh(); }
      catch (e) { b.disabled = false; if (e.code === 'CONFIRM') return TM.confirmBox(e.message, () => go(true)); err.textContent = e.message; err.hidden = false; }
    };
    if ($('#dSave')) $('#dSave').onclick = () => go(false);
    if ($('#dDel')) $('#dDel').onclick = () => dialog('<h3>' + icon('alert') + 'Delete ' + esc(doc.DocID) + '?</h3><p>' + esc(doc.VehicleNo) + ' · ' + esc(doc.DocType) + ', expiry ' + esc(fmtDate(doc.ExpiryDate)) + '. For a renewal, use "Renew" instead so the old one stays as history.</p>' +
      '<div class="actions"><button class="btn" data-dclose>Keep it</button><button class="btn btn-primary" id="doDel">Delete</button></div>', (dd, close) => {
      dd.querySelector('#doDel').onclick = async () => {
        try { const r = await api('/api/docs/delete', { id: doc.DocID }); S.data.Documents = r.rows; close(); d.close(); toast('Deleted ' + doc.DocID + '.'); refresh(); }
        catch (e) { close(); toast(e.message, true); }
      };
    });
  }
  const refresh = () => { if ($('#dBody')) draw(); else renderAlerts(); };
  async function download() {
    try {
      const X = await loadXlsx(), latest = new Set(TM.currentDocs().map(d => d.DocID));
      TM.xlFile(X, 'Vehicle documents', ['ID', 'Vehicle', 'Document', 'Number', 'Issue date', 'Expiry date', 'Days left', 'Status', 'Copy uploaded', 'Remarks', 'Entered by', 'Entered at'],
        docs().slice().sort((a, b) => a.VehicleNo.localeCompare(b.VehicleNo) || a.DocType.localeCompare(b.DocType)).map(d => [d.DocID, d.VehicleNo, d.DocType, d.DocNo, fmtDate(d.IssueDate), fmtDate(d.ExpiryDate), daysTo(d.ExpiryDate), latest.has(d.DocID) ? 'Current' : 'Renewed', d.FileKey ? 'Yes' : '', d.Remarks, d.CreatedBy, d.CreatedAt]),
        'Vehicle documents ' + todayIso() + '.xlsx');
    } catch (e) { toast(e.message, true); }
  }

  // ------------------------------------------------------------ expiry alerts
  function renderAlerts() {
    setTitle('Expiry Alerts', 'Documents and licences');
    const a = TM.alertDays();
    const docRows = TM.docAlerts(D.allAlerts), lic = TM.licenceAlerts(D.allAlerts);
    const band = n => n < 0 ? 'Expired' : n <= a.orange ? 'Within ' + a.orange + ' days' : n <= a.yellow ? 'Within ' + a.yellow + ' days' : 'Later';
    const count = (list, f) => list.filter(x => f(x.n)).length;
    const all = docRows.concat(lic);
    $('#content').innerHTML = '<div class="tiles alert-tiles">' +
      [['bad', 'Expired', count(all, n => n < 0)], ['warn', 'Within ' + a.orange + ' days', count(all, n => n >= 0 && n <= a.orange)], ['yellow', 'Within ' + a.yellow + ' days', count(all, n => n > a.orange && n <= a.yellow)]]
        .map(t => '<div class="tile alert-' + t[0] + '"><span class="tile-ico">' + icon('bell') + '</span><span><b>' + t[2] + '</b><span>' + t[1] + '</span><small>Vehicle documents + driver licences</small></span></div>').join('') + '</div>' +
      '<div class="card"><div class="toolbar"><h3 class="sec-title" style="margin:0;border:0">' + icon('file') + 'Vehicle documents</h3><span class="grow"></span><label class="field-inline"><input type="checkbox" id="aAll"' + (D.allAlerts ? ' checked' : '') + '><span>Show all, not only due</span></label>' +
      '<button class="btn" id="aPrint">' + icon('file') + 'Print</button>' + (canAdd() ? '<a class="btn" href="#/documents">' + icon('plus') + 'Add / renew</a>' : '') + '</div>' +
      (docRows.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Vehicle</th><th>Document</th><th>Number</th><th>Expiry</th><th>Status</th></tr></thead><tbody>' +
        docRows.map(x => '<tr class="click" data-doc="' + esc(x.d.DocID) + '"><td class="key-cell">' + esc(x.d.VehicleNo) + '</td><td>' + esc(x.d.DocType) + '</td><td>' + esc(x.d.DocNo || '-') + '</td><td>' + esc(fmtDate(x.d.ExpiryDate)) + '</td><td>' + expiryPill(x.d.ExpiryDate) + ' <small class="muted">' + band(x.n) + '</small></td></tr>').join('') + '</tbody></table></div>'
        : '<div class="empty" style="padding:28px">' + icon('check') + '<p>' + (docs().length ? 'No vehicle document expires in the next ' + a.yellow + ' days.' : 'No vehicle documents entered yet. Add them in Maintenance and Assets > Documents.') + '</p></div>') + '</div>' +
      '<div class="card" style="margin-top:20px"><div class="toolbar"><h3 class="sec-title" style="margin:0;border:0">' + icon('idCard') + 'Driver licences</h3><span class="grow"></span>' + (canView() ? '<a class="btn" href="#/m/Drivers">' + icon('idCard') + 'Drivers</a>' : '') + '</div>' +
      (lic.length ? '<div class="table-wrap"><table class="grid cards"><thead><tr><th>Driver</th><th>Emp ID</th><th>Licence no</th><th>Expiry</th><th>Status</th></tr></thead><tbody>' +
        lic.map(x => '<tr><td class="key-cell">' + esc(x.d.DriverName) + '</td><td>' + esc(x.d.EmployeeID) + '</td><td>' + esc(x.d.LicenceNo || '-') + '</td><td>' + esc(fmtDate(x.d.LicenceExpiry)) + '</td><td>' + expiryPill(x.d.LicenceExpiry) + ' <small class="muted">' + band(x.n) + '</small></td></tr>').join('') + '</tbody></table></div>'
        : '<div class="empty" style="padding:28px">' + icon('check') + '<p>No driver licence expires in the next ' + a.yellow + ' days.</p></div>') + '</div>' +
      '<p class="foot-note">Red = expired, orange = within ' + a.orange + ' days, yellow = within ' + a.yellow + ' days. The day limits are in App Settings (DocAlertOrangeDays, DocAlertYellowDays). Only the latest document of each vehicle and type is checked.</p>';
    TM.labelCells($('#content'));
    $('#aAll').onchange = e => { D.allAlerts = e.target.checked; renderAlerts(); };
    $('#aPrint').onclick = () => window.print();
    document.querySelectorAll('#content [data-doc]').forEach(tr => tr.onclick = () => { const d = docs().find(x => x.DocID === tr.dataset.doc); if (d) editor(d); });
  }
})();
