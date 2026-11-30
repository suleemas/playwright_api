const fs = require('fs');
const path = require('path');

// Generates one self-contained, standalone HTML report per run (same
// visual template as the earlier CompanyStore report Fuji shared as an
// example), at the granularity Fuji asked for (2026-11-16): one row per
// TEST CASE, not one card per individual expect() call. Reads the
// "report-row" attachment that testcases/promotion/filter-promotion-by-
// product's spec file (via commons/promotion/result-logger.js's
// attachReportRow) stashes on test.info() right before its own real
// assertions run -- so the row survives even when the TC fails, and
// always carries the REAL promotion_id numbers resolved for this run
// (never the sheet's/spec's own numbering), not just pass/fail.
//
// Any OTHER spec in this repo that hasn't adopted attachReportRow yet
// still shows up in the report (counted correctly in the verdict/groups),
// just without Expected/Actual detail -- this reporter never assumes
// every test attached one.
class HtmlReporter {
  constructor() {
    this.rows = [];
    this.env = process.env.env || 'dev';
  }

  onBegin(config) {
    this.startedAt = new Date();
    this.startTime = Date.now();
    this.workers = (config && config.workers) || 1;
  }

  onTestEnd(test, result) {
    const filePath = test.location.file;
    const fileName = path.basename(filePath);
    const fileRelPath = path.relative(process.cwd(), filePath);

    let reportData = null;
    const reportAttachment = result.attachments.find((a) => a.name === 'report-row');
    if (reportAttachment && reportAttachment.body) {
      try {
        reportData = JSON.parse(reportAttachment.body.toString('utf-8'));
      } catch (err) {
        // leave reportData null if the attachment was somehow unparseable
      }
    }

    this.rows.push({
      fileName,
      fileRelPath,
      title: test.title,
      status: normalizeStatus(result.status),
      duration: result.duration,
      errorMessage: result.error ? String(result.error.message || result.error).split('\n')[0] : null,
      reportData,
    });
  }

  onEnd() {
    const outDir = path.join(process.cwd(), 'qa-results');
    fs.mkdirSync(outDir, { recursive: true });
    const suites = [
      {
        matches: (file) => file.includes('/Validation/'),
        title: 'process-s3-file-validation',
        fileName: 'process-s3-file-validation.html',
      },
      {
        matches: (file) => file.includes('/import_lotuss_promotion/'),
        title: 'import_lotuss_promotion',
        fileName: 'import-lotuss-promotion.html',
      },
      {
        matches: (file) => file.includes('/create_multiple_promotion/'),
        title: 'create_multiple_promotion',
        fileName: 'create-multiple-promotion.html',
      },
      {
        matches: (file) => file.includes('/update_multiple_promotion/'),
        title: 'update_multiple_promotion',
        fileName: 'update-multiple-promotion.html',
      },
      {
        matches: (file) => file.includes('query_products_badge')
          || file.includes('query-products-badge'),
        title: 'Promotion query_products_badge',
        fileName: 'promotion-query-products-badge.html',
      },
    ];

    for (const suite of suites) {
      const reportRows = this.rows.filter((row) => suite.matches(row.fileRelPath));
      if (reportRows.length === 0) continue;
      const outFile = path.join(outDir, suite.fileName);
      const html = renderReport({
        rows: reportRows,
        env: this.env,
        workers: this.workers,
        startedAt: this.startedAt,
        totalDurationMs: Date.now() - this.startTime,
        suiteTitle: suite.title,
        reportFileName: suite.fileName,
      });
      fs.writeFileSync(outFile, html, 'utf-8');
      process.stdout.write(`\nQA HTML report: ${outFile}\n`);
    }
  }
}

function normalizeStatus(status) {
  if (status === 'passed') return 'passed';
  if (status === 'skipped') return 'skipped';
  return 'failed'; // failed, timedOut, interrupted
}

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatJson(value) {
  if (value === undefined) return '';
  try {
    return JSON.stringify(value, null, 2);
  } catch (err) {
    return String(value);
  }
}

// dd/mm/BE HH:mm:ss (Thai Buddhist year), matching the earlier
// CompanyStore report's "10/11/2569 13:19:49" style.
function formatThaiDateTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  const be = date.getFullYear() + 543;
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${be} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function renderReport({ rows, env, workers, startedAt, totalDurationMs, suiteTitle, reportFileName }) {
  const total = rows.length;
  const passCount = rows.filter((r) => r.status === 'passed').length;
  const failCount = rows.filter((r) => r.status === 'failed').length;
  const skipCount = rows.filter((r) => r.status === 'skipped').length;
  const passRate = total ? (passCount / total) * 100 : 0;
  const circumference = 2 * Math.PI * 46; // r=46, same ring as the template
  const dash = ((passRate / 100) * circumference).toFixed(1);

  // Pull the promotion_id mapping (position -> real server promotion_id
  // for this run) out of whichever row happened to carry one -- every TC
  // in the same run shares the same 18-entry map, so the first one found
  // is enough.
  const mappingRow = rows.find((r) => r.reportData && r.reportData.promotionIdMap);
  const promotionIdMap = mappingRow ? mappingRow.reportData.promotionIdMap : null;

  const fileOrder = [];
  rows.forEach((r) => {
    if (!fileOrder.includes(r.fileName)) fileOrder.push(r.fileName);
  });

  const groupsHtml = fileOrder
    .map((fileName) => {
      const groupRows = rows.filter((r) => r.fileName === fileName);
      const groupPass = groupRows.filter((r) => r.status === 'passed').length;
      const groupTotal = groupRows.length;
      const pct = groupTotal ? (groupPass / groupTotal) * 100 : 0;
      const relPath = groupRows[0] ? groupRows[0].fileRelPath : fileName;
      return `<div class="grow"><div>${escapeHtml(fileName)}<small>${escapeHtml(relPath)}</small></div><div class="bar"><span style="width:${pct.toFixed(0)}%"></span><i style="width:${(100 - pct).toFixed(0)}%"></i></div><div class="n">${groupPass} / ${groupTotal}</div></div>`;
    })
    .join('');

  const failingRows = rows.filter((r) => r.status === 'failed');
  const issuesHtml = failingRows.length
    ? failingRows
        .map((r) => {
          const note = r.reportData
            ? [r.reportData.expectedText, r.reportData.actualText].filter(Boolean).join('\n')
            : r.errorMessage || '(ไม่มีรายละเอียดเพิ่มเติม)';
          return `<div class="issue"><h3>${escapeHtml(r.title)}</h3><p class="muted">${escapeHtml(r.fileName)}</p><div class="ev">${escapeHtml(note)}</div></div>`;
        })
        .join('')
    : '<p class="muted">รอบนี้ไม่มี test ที่ fail</p>';

  const promotionIdMapHtml = promotionIdMap
    ? `<section aria-labelledby="promo-map-title">
      <h2 id="promo-map-title">Promotion ID ที่ใช้ในรอบนี้ (fixture 18 ตัว)</h2>
      <div class="tablebox"><table><thead><tr><th>ตำแหน่ง</th><th>promotion_id</th></tr></thead><tbody>
      ${Object.keys(promotionIdMap)
        .sort((a, b) => Number(a) - Number(b))
        .map((position) => `<tr><td>#${escapeHtml(position)}</td><td>${escapeHtml(promotionIdMap[position])}</td></tr>`)
        .join('')}
      </tbody></table></div>
    </section>`
    : '';

  const tableRowsHtml = fileOrder
    .map((fileName) => {
      const groupRows = rows.filter((r) => r.fileName === fileName);
      const relPath = groupRows[0] ? groupRows[0].fileRelPath : fileName;
      const separator = `<tr class="spec-separator"><td colspan="6"><span>${escapeHtml(fileName)}</span><code>${escapeHtml(relPath)}</code></td></tr>`;
      const body = groupRows.map((r) => renderRow(r)).join('');
      return separator + body;
    })
    .join('');

  const totalDurationSec = (totalDurationMs / 1000).toFixed(1);

  return `<!doctype html>
<html lang="th"><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(suiteTitle)} — Test Execution Report</title>
  <style>
    :root{--bg:#F4F6F8;--surface:#FFF;--ink:#16212E;--muted:#5A6778;--line:#DCE2E9;--accent:#1D4E89;--accent-soft:#E6EEF8;--pass:#1E7A4C;--pass-bg:#E3F4EA;--fail:#B42318;--fail-bg:#FDECEA;--warn:#9A6200;--warn-bg:#FFF4DB;--code-bg:#EEF1F5;--sans:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
    @media(prefers-color-scheme:dark){:root:not([data-theme=light]){color-scheme:dark;--bg:#0F151C;--surface:#17202A;--ink:#E6EBF1;--muted:#9AA8B8;--line:#2A3644;--accent:#7FB0EC;--accent-soft:#1C2B3D;--pass:#5FCB91;--pass-bg:#15301F;--fail:#FF8A7D;--fail-bg:#3A1A17;--warn:#F2C063;--warn-bg:#35290F;--code-bg:#1E2833}}
    :root[data-theme=dark]{color-scheme:dark;--bg:#0F151C;--surface:#17202A;--ink:#E6EBF1;--muted:#9AA8B8;--line:#2A3644;--accent:#7FB0EC;--accent-soft:#1C2B3D;--pass:#5FCB91;--pass-bg:#15301F;--fail:#FF8A7D;--fail-bg:#3A1A17;--warn:#F2C063;--warn-bg:#35290F;--code-bg:#1E2833}
    *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 var(--sans)}.wrap{max-width:1180px;margin:auto;padding:32px 20px 60px;display:grid;gap:30px}
    h1,h2,h3,p{margin:0}h1{font-size:28px;line-height:1.3}h2{font-size:19px}section{display:grid;gap:14px}header{display:grid;gap:10px}.eyebrow{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--accent);font-weight:700}.meta{display:flex;flex-wrap:wrap;gap:8px 24px;color:var(--muted);font-size:14px}.meta b{color:var(--ink)}
    .verdict{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:20px;display:grid;grid-template-columns:auto 1fr;gap:20px;align-items:center}.ring{width:112px;height:112px}.ring text{font-family:var(--sans);fill:var(--ink)}.nums{display:flex;flex-wrap:wrap;gap:12px 32px}.num{display:grid}.num .v{font-size:30px;font-weight:700;line-height:1.1}.num .l{font-size:13px;color:var(--muted)}.v.pass{color:var(--pass)}.v.fail{color:var(--fail)}.v.warn{color:var(--warn)}.verdict p{margin-top:10px}
    .groups{display:grid;gap:10px}.grow{display:grid;grid-template-columns:minmax(150px,260px) 1fr 70px;gap:14px;align-items:center}.grow small{display:block;color:var(--muted);font-size:12px;overflow-wrap:anywhere}.bar{height:12px;border-radius:6px;background:var(--fail-bg);overflow:hidden;display:flex}.bar span{height:100%;background:var(--pass)}.bar i{height:100%;background:var(--fail);opacity:.75}.grow .n{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}
    .issues{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px}.issue{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:16px;display:grid;gap:8px;align-content:start}.issue h3{font-size:16px}.issue p{margin-top:4px}.ev{font:12.5px/1.5 var(--mono);background:var(--code-bg);border-radius:6px;padding:8px 10px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}
    .pill{display:inline-flex;align-items:center;font-size:12px;font-weight:700;border-radius:999px;padding:2px 10px;white-space:nowrap}.pill.pass{background:var(--pass-bg);color:var(--pass)}.pill.fail{background:var(--fail-bg);color:var(--fail)}.pill.warn{background:var(--warn-bg);color:var(--warn)}.pill.skip{background:var(--code-bg);color:var(--muted)}.pill.tc{background:var(--accent-soft);color:var(--accent);font-family:var(--mono)}
    .header-actions{display:flex;justify-content:flex-end}.download-button{font:inherit;font-size:14px;font-weight:700;border:1px solid var(--accent);border-radius:8px;background:var(--accent);color:#fff;padding:9px 16px;cursor:pointer}.download-button:hover{filter:brightness(.92)}.download-button:focus-visible{outline:3px solid var(--accent-soft);outline-offset:2px}
    .toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}.filters{display:flex;flex-wrap:wrap;gap:6px}.filters button{font:inherit;font-size:13px;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:4px 14px;cursor:pointer}.filters button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}.tablebox{overflow:auto;background:var(--surface);border:1px solid var(--line);border-radius:10px}table{border-collapse:collapse;width:100%;min-width:760px;font-size:13.5px}th,td{text-align:left;vertical-align:top;padding:10px 12px;border-bottom:1px solid var(--line)}th{font-size:12px;text-transform:uppercase;color:var(--muted);background:var(--bg);position:sticky;top:0}tbody tr:last-child td{border-bottom:0}.spec-separator td{background:var(--accent-soft);border-top:2px solid var(--accent);border-bottom:1px solid var(--accent);padding:9px 12px}.spec-separator span{display:block;color:var(--accent);font-weight:750;font-size:13px}.spec-separator code{display:block;color:var(--muted);font:11.5px var(--mono);overflow-wrap:anywhere}td.tc{font:13px var(--mono);white-space:nowrap}td.ms{text-align:right;color:var(--muted);white-space:nowrap}.block{display:block}.muted{color:var(--muted);font-size:12px}.test-row.is-fail td.tc{box-shadow:inset 3px 0 var(--fail)}details{margin-top:6px}summary{cursor:pointer;color:var(--accent);font-size:12.5px}pre{white-space:pre-wrap;overflow-wrap:anywhere}
    footer{font-size:13px;color:var(--muted)}@media(max-width:600px){.wrap{padding:20px 12px 40px}.verdict{grid-template-columns:1fr;justify-items:start}.grow{grid-template-columns:1fr 56px}.grow .bar{grid-column:1/-1;grid-row:2}.meta{gap:6px 14px}}
  </style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="eyebrow">QA Automation · Test Execution Report</div>
    <h1>${escapeHtml(suiteTitle)} — ผลรัน Automation</h1>
    <div class="meta">
      <span>รันเมื่อ <b>${formatThaiDateTime(startedAt)}</b></span>
      <span>Environment <b>${escapeHtml(env.toUpperCase())}</b></span>
      <span>Tool <b>Playwright API</b></span>
      <span>Workers <b>${escapeHtml(workers)}</b></span>
      <span>เวลารันรวม <b>${totalDurationSec} วินาที</b></span>
      <span>Repository <b class="mono">qa-automate-core-service</b></span>
    </div>
    <div class="header-actions">
          <button id="download-report" class="download-button" type="button" data-filename="${escapeHtml(reportFileName)}">ดาวน์โหลดรายงาน HTML</button>
    </div>
  </header>
  <section aria-label="สรุปผล">
    <div class="verdict">
      <svg class="ring" viewBox="0 0 112 112" role="img" aria-label="ผ่าน ${passCount} จาก ${total} ข้อ (${passRate.toFixed(1)}%)">
        <circle cx="56" cy="56" r="46" fill="none" stroke="var(--fail-bg)" stroke-width="12"></circle>
        <circle cx="56" cy="56" r="46" fill="none" stroke="var(--pass)" stroke-width="12" stroke-dasharray="${dash} ${circumference.toFixed(1)}" transform="rotate(-90 56 56)"></circle>
        <text x="56" y="56" text-anchor="middle" font-size="21" font-weight="700">${passRate.toFixed(1)}%</text>
        <text x="56" y="75" text-anchor="middle" font-size="11" fill="var(--muted)">pass rate</text>
      </svg>
      <div>
        <div class="nums">
          <div class="num"><span class="v">${total}</span><span class="l">Test cases</span></div>
          <div class="num"><span class="v pass">${passCount}</span><span class="l">Pass</span></div>
          <div class="num"><span class="v fail">${failCount}</span><span class="l">Fail</span></div>
          <div class="num"><span class="v">${skipCount}</span><span class="l">Skipped</span></div>
        </div>
        <p>สรุประดับ test case (ไม่ลงรายละเอียดระดับ assertion เดี่ยวๆ) · Expected/Actual อ้างอิงเงื่อนไขจาก test scripts</p>
      </div>
    </div>
  </section>
  ${promotionIdMapHtml}
  <section aria-labelledby="groups-title">
    <h2 id="groups-title">ผลแยกตามกลุ่ม</h2>
    <div class="groups">${groupsHtml}</div>
  </section>
  <section aria-labelledby="issues-title">
    <h2 id="issues-title">สาเหตุที่ไม่ผ่าน (${failCount} ข้อ)</h2>
    <div class="issues">${issuesHtml}</div>
  </section>
  <section aria-labelledby="results-title">
    <div class="toolbar">
      <h2 id="results-title">ผลรายข้อ</h2>
      <div class="filters" role="group" aria-label="กรองผล">
        <button type="button" data-filter="all" aria-pressed="true">ทั้งหมด ${total}</button>
        <button type="button" data-filter="passed" aria-pressed="false">Pass ${passCount}</button>
        <button type="button" data-filter="failed" aria-pressed="false">Fail ${failCount}</button>
        <button type="button" data-filter="skipped" aria-pressed="false">Skipped ${skipCount}</button>
      </div>
    </div>
    <div class="tablebox"><table>
      <thead><tr><th>TC</th><th>Scenario / รายละเอียด</th><th>Expected</th><th>Actual</th><th>Result</th><th>ms</th></tr></thead>
      <tbody>${tableRowsHtml}</tbody>
    </table></div>
    <p class="muted">เปิด “ดู request/response” เพื่อดู request body / response body จริงของ TC นั้น · ผล Fail แสดงสาเหตุจาก Expected/Actual ด้านบน</p>
  </section>
  <footer>รายงานสร้างจาก Playwright test results ของรอบนี้ (html-reporter.js) · ไฟล์นี้เป็น standalone HTML</footer>
</div>
<script>
  document.getElementById('download-report').addEventListener('click', () => {
    const reportHtml = '<!doctype html>\\n' + document.documentElement.outerHTML;
    const reportBlob = new Blob([reportHtml], { type: 'text/html;charset=utf-8' });
    const reportUrl = URL.createObjectURL(reportBlob);
    const downloadLink = document.createElement('a');
    downloadLink.href = reportUrl;
    downloadLink.download = document.getElementById('download-report').dataset.filename;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    URL.revokeObjectURL(reportUrl);
  });

  const buttons = [...document.querySelectorAll('[data-filter]')];
  const rows = [...document.querySelectorAll('.test-row')];
  buttons.forEach((button) => button.addEventListener('click', () => {
    buttons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    const filter = button.dataset.filter;
    rows.forEach((row) => {
      row.hidden = filter !== 'all' && row.dataset.status !== filter;
    });
    document.querySelectorAll('.spec-separator').forEach((separator) => {
      let nextRow = separator.nextElementSibling;
      let hasVisibleTests = false;
      while (nextRow && !nextRow.classList.contains('spec-separator')) {
        if (nextRow.classList.contains('test-row') && !nextRow.hidden) hasVisibleTests = true;
        nextRow = nextRow.nextElementSibling;
      }
      separator.hidden = !hasVisibleTests;
    });
  }));
</script>
</body></html>
`;
}

function renderRow(r) {
  const pillClass = r.status === 'passed' ? 'pass' : r.status === 'skipped' ? 'skip' : 'fail';
  const pillText = r.status === 'passed' ? 'ผ่าน' : r.status === 'skipped' ? 'ข้าม' : 'ไม่ผ่าน';
  const tcMatch = r.title.match(/^([A-Za-z0-9_]+):/);
  const tcLabel = tcMatch ? tcMatch[1] : r.title.slice(0, 24);

  const expectedCell = r.reportData ? escapeHtml(r.reportData.expectedText) : '<span class="muted">(ไม่มีข้อมูล report row)</span>';
  const actualCell = r.reportData ? escapeHtml(r.reportData.actualText) : '<span class="muted">-</span>';

  const detailHtml = r.reportData
    ? `<details><summary>ดู request/response</summary>
      <div class="ev">Request: ${escapeHtml(formatJson(r.reportData.requestBody))}</div>
      <div class="ev">Response (HTTP ${escapeHtml(r.reportData.httpStatus)}): ${escapeHtml(formatJson(r.reportData.responseBody))}</div>
    </details>`
    : r.errorMessage
      ? `<div class="ev">${escapeHtml(r.errorMessage)}</div>`
      : '';

  return `<tr class="test-row is-${pillClass === 'pass' ? 'pass' : 'fail'}" data-status="${r.status}">
      <td class="tc">${escapeHtml(tcLabel)}</td>
      <td><b>${escapeHtml(r.title)}</b>${detailHtml}</td>
      <td><div class="ev">${expectedCell}</div></td>
      <td><div class="ev">${actualCell}</div></td>
      <td><span class="pill ${pillClass}">${pillText}</span></td>
      <td class="ms">${escapeHtml(r.duration)}</td>
    </tr>`;
}

module.exports = HtmlReporter;
