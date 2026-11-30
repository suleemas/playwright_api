// Local copies of the import_lotuss_promotion_tier CSVs on S3, so a test can
// work out what every promotion should look like. The test cannot read S3,
// so these files must be the SAME bytes as the ones uploaded to
// test/<name> on S3 -- whenever a file on S3 changes, replace its copy in
// dataset/promotion/process-s3-file/files/import-lotuss-promotion-tier/.
// The spec compares the job's total_group_id_processed with the copy, so a
// copy that no longer matches S3 shows up as a clear error.
//
// Rules used to turn rows into expected promotions (sheet + dev, 2026-11-23):
//   - a row whose website_ids is not the seller's is ignored entirely
//     (seller 92 = go_fresh, 93 = hyper)
//   - rows without a group_id are not part of any group
//   - one promotion per group_id; name / description / from_date / to_date
//     / import_behaviour come from the group's FIRST row ("tier แรก")
//   - one condition + one value per row (tier)
const fs = require('fs');
const path = require('path');

const FILES_DIR = path.join(__dirname, '../../../dataset/promotion/process-s3-file/files/import-lotuss-promotion-tier');
const WEBSITE_FOR_SELLER = { 92: 'go_fresh', 93: 'hyper' };

// Minimal RFC 4180 parser: quoted fields, "" escapes, commas and newlines
// inside quotes, CRLF or LF, optional UTF-8 BOM.
function parseCsv(text) {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i += 1; } else if (ch === '"') { inQuotes = false; } else { field += ch; }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field); rows.push(row); row = []; field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

// filename: the S3 key used in the request (e.g. "test/x.csv"); the copy is
// looked up by its base name.
function loadTierCsv(filename, sellerId) {
  const file = path.join(FILES_DIR, path.basename(filename));
  if (!fs.existsSync(file)) {
    throw new Error(`No local copy of ${filename}: put the same file as on S3 at ${path.relative(process.cwd(), file)}`);
  }
  const [header, ...data] = parseCsv(fs.readFileSync(file, 'utf8'));
  const keys = header.map((h) => h.trim().toLowerCase());
  const website = WEBSITE_FOR_SELLER[sellerId];
  const groups = new Map();
  data.forEach((values, index) => {
    const row = { line: index + 2 };
    keys.forEach((key, i) => { row[key] = values[i] === undefined ? '' : values[i]; });
    if (row.website_ids !== website || !row.group_id) return;
    const groupId = Number(row.group_id);
    if (!groups.has(groupId)) groups.set(groupId, []);
    groups.get(groupId).push(row);
  });
  return { file: path.basename(file), groups, groupIds: [...groups.keys()] };
}

// "DD-MM-YYYY" (Bangkok, UTC+7) -> the UTC "YYYY-MM-DD hh:mm:ss" that
// get_promo_detail returns: from_date starts 00:00:00, to_date ends
// 23:59:59 local. Seen on DEV 2026-11-27: "05-11-2026" ->
// start_date "2026-11-04 17:00:00", end_date "2026-11-05 16:59:59".
function bangkokDateToUtc(value, endOfDay) {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  const local = endOfDay ? Date.UTC(+yyyy, +mm - 1, +dd, 23, 59, 59) : Date.UTC(+yyyy, +mm - 1, +dd, 0, 0, 0);
  const check = new Date(local);
  if (check.getUTCDate() !== +dd || check.getUTCMonth() !== +mm - 1) return null; // e.g. 31-06
  return new Date(local - 7 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19);
}

function skuCount(products) {
  return products.split(',').map((s) => s.trim()).filter(Boolean).length;
}

module.exports = { parseCsv, loadTierCsv, bangkokDateToUtc, skuCount, FILES_DIR };
