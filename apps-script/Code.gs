/**
 * Mt. Pleasant Seed Co. — Google Apps Script API for the "seed bank" spreadsheet.
 *
 * Deploy: Extensions → Apps Script (from inside the seed bank sheet) → paste this file →
 *   Project Settings → Script properties → add API_TOKEN = <long random string>
 *   Deploy → New deployment → Web app → Execute as: Me; Who has access: Anyone.
 *
 * GET  ?token=…                      → { packets, schedule, plantings, notes, settings }
 * POST body (text/plain JSON):
 *   { token, action: "upsert_planting", record }
 *   { token, action: "delete_planting", id }
 *   { token, action: "upsert_note",     record }
 *   { token, action: "delete_note",     id }
 *   { token, action: "set_setting",     key, value }
 *   { token, action: "upsert_packet",   record }   → catalog_clean, keyed on packet_id
 *   { token, action: "upsert_schedule", record }   → schedule, keyed on packet_id
 *   { token, action: "upload_image", packet_id, mime, data(base64) }
 *        → saves the cover to Drive ("Seed Almanac covers" folder, link-viewable),
 *          writes its thumbnail URL into catalog_clean.cover_image, trashes the old one.
 *          First run asks you to re-authorize the script for Drive access.
 *   { token, action: "upsert_journal", record } / { token, action: "delete_journal", id }   → journal tab
 *   { token, action: "upload_avatar", who, mime, data(base64) }
 *        → saves a gnome avatar to Drive and stores its URL in settings as avatar_<who>
 *
 * The client posts as text/plain so the browser sends a "simple" request and skips the CORS
 * preflight, which Apps Script web apps cannot answer.
 */

var TABS = {
  catalog: 'catalog_clean',
  schedule: 'schedule',
  plantings: 'plantings',
  notes: 'notes',
  settings: 'settings',
  journal: 'journal',
};

// Header row → snake_case keys ("annual/perennial" → "annual_perennial").
function keyOf_(h) {
  return String(h).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function sheet_(name) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('Missing tab: ' + name);
  return sh;
}

// Display values: dates/numbers come back exactly as shown in the sheet, so the client
// never receives timezone-shifted Date objects.
function readTable_(name, idKey) {
  var values = sheet_(name).getDataRange().getDisplayValues();
  if (values.length < 2) return [];
  var keys = values[0].map(keyOf_);
  var out = [];
  for (var r = 1; r < values.length; r++) {
    var obj = {};
    for (var c = 0; c < keys.length; c++) if (keys[c]) obj[keys[c]] = values[r][c];
    if (idKey && !obj[idKey]) continue; // skip blank / placeholder rows (e.g. empty binder slot)
    out.push(obj);
  }
  return out;
}

function readSettings_() {
  var rows = readTable_(TABS.settings, 'key');
  var s = {};
  rows.forEach(function (r) { s[r.key] = r.value; });
  return s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function checkToken_(token) {
  var expected = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
  if (!expected || token !== expected) throw new Error('Unauthorized');
}

function doGet(e) {
  try {
    checkToken_(e.parameter.token);
    return json_({
      ok: true,
      packets: readTable_(TABS.catalog, 'packet_id'),
      schedule: readTable_(TABS.schedule, 'packet_id'),
      plantings: readTable_(TABS.plantings, 'planting_id'),
      notes: readTable_(TABS.notes, 'note_id'),
      journal: readTable_(TABS.journal, 'entry_id'),
      settings: readSettings_(),
      server_time: new Date().toISOString(),
    });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var body = JSON.parse(e.postData.contents);
    checkToken_(body.token);
    lock.waitLock(10000); // serialize writes from multiple phones
    switch (body.action) {
      case 'upsert_planting': return json_({ ok: true, record: upsert_(TABS.plantings, 'planting_id', body.record) });
      case 'delete_planting': return json_({ ok: true, deleted: delete_(TABS.plantings, body.id) });
      case 'upsert_note':     return json_({ ok: true, record: upsert_(TABS.notes, 'note_id', body.record) });
      case 'delete_note':     return json_({ ok: true, deleted: delete_(TABS.notes, body.id) });
      case 'set_setting':     return json_({ ok: true, record: upsert_(TABS.settings, 'key', { key: body.key, value: body.value }) });
      case 'upsert_packet':   return json_({ ok: true, record: upsert_(TABS.catalog, 'packet_id', body.record) });
      case 'upsert_schedule': return json_({ ok: true, record: upsert_(TABS.schedule, 'packet_id', body.record) });
      case 'upload_image':    return json_({ ok: true, url: uploadImage_(body) });
      case 'upsert_journal':  return json_({ ok: true, record: upsert_(TABS.journal, 'entry_id', body.record) });
      case 'delete_journal':  return json_({ ok: true, deleted: delete_(TABS.journal, body.id) });
      case 'upload_avatar':   return json_({ ok: true, url: uploadAvatar_(body) });
      default: throw new Error('Unknown action: ' + body.action);
    }
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

// Row-level upsert keyed on the first column. Unknown keys are ignored; columns the record
// omits keep their existing value (so two people editing different fields don't clobber).
function upsert_(name, idKey, record) {
  if (!record || !record[idKey]) throw new Error('Record missing ' + idKey);
  var sh = sheet_(name);
  var values = sh.getDataRange().getValues();
  var keys = values[0].map(keyOf_);
  var idCol = keys.indexOf(idKey);
  var rowIdx = -1;
  for (var r = 1; r < values.length; r++) {
    if (String(values[r][idCol]) === String(record[idKey])) { rowIdx = r; break; }
  }
  var row = rowIdx >= 0 ? values[rowIdx].slice() : keys.map(function () { return ''; });
  keys.forEach(function (k, c) {
    if (k && Object.prototype.hasOwnProperty.call(record, k)) row[c] = record[k] == null ? '' : String(record[k]);
  });
  var target = rowIdx >= 0 ? rowIdx + 1 : sh.getLastRow() + 1;
  var range = sh.getRange(target, 1, 1, keys.length);
  range.setNumberFormat('@'); // store as plain text: no date/number coercion
  range.setValues([row]);
  var out = {};
  keys.forEach(function (k, c) { if (k) out[k] = row[c]; });
  return out;
}

function delete_(name, id) {
  var sh = sheet_(name);
  var values = sh.getDataRange().getValues();
  for (var r = 1; r < values.length; r++) {
    if (String(values[r][0]) === String(id)) { sh.deleteRow(r + 1); return true; }
  }
  return false;
}

function coverFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('COVER_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (_) {} }
  var folder = DriveApp.createFolder('Seed Almanac covers');
  props.setProperty('COVER_FOLDER_ID', folder.getId());
  return folder;
}

function uploadImage_(body) {
  if (!body.packet_id || !body.data) throw new Error('upload_image needs packet_id and data');
  var ext = body.mime === 'image/png' ? '.png' : '.jpg';
  var blob = Utilities.newBlob(Utilities.base64Decode(body.data), body.mime, body.packet_id + ext);
  var file = coverFolder_().createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var url = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1200';

  // trash the previous cover for this packet, if any
  var prev = (readTable_(TABS.catalog, 'packet_id').filter(function (p) { return p.packet_id === body.packet_id; })[0] || {}).cover_image;
  var m = prev && String(prev).match(/id=([^&]+)/);
  if (m) { try { DriveApp.getFileById(m[1]).setTrashed(true); } catch (_) {} }

  upsert_(TABS.catalog, 'packet_id', { packet_id: body.packet_id, cover_image: url });
  return url;
}

function uploadAvatar_(body) {
  if (!/^[a-z]+$/.test(body.who || '')) throw new Error('upload_avatar needs who');
  var ext = body.mime === 'image/png' ? '.png' : '.jpg';
  var blob = Utilities.newBlob(Utilities.base64Decode(body.data), body.mime, 'avatar-' + body.who + ext);
  var file = coverFolder_().createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var url = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w800';
  var prev = readSettings_()['avatar_' + body.who];
  var m = prev && String(prev).match(/id=([^&]+)/);
  if (m) { try { DriveApp.getFileById(m[1]).setTrashed(true); } catch (_) {} }
  upsert_(TABS.settings, 'key', { key: 'avatar_' + body.who, value: url });
  return url;
}
