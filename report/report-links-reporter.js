const fs = require('fs');
const path = require('path');
const {
  getReportFileSuffix,
  getReportRunId,
} = require('./report-run-id');

function latestReportPath(reportDir, runId, reportFileName) {
  const testResultsDir = path.join(process.cwd(), 'test-results', runId);
  const candidates = [
    path.join(testResultsDir, reportFileName),
    path.join(reportDir, reportFileName),
  ].filter((candidate) => fs.existsSync(candidate));

  if (candidates.length === 0) return null;
  return candidates.sort((left, right) => (
    fs.statSync(right).mtimeMs - fs.statSync(left).mtimeMs
  ))[0];
}

class ReportLinksReporter {
  onEnd() {
    const runId = getReportRunId();
    const reportFileSuffix = getReportFileSuffix();
    const reportDir = path.join(process.cwd(), 'playwright-report', runId);
    const playwrightReportPath = path.join(reportDir, 'playwright-html', 'index.html');
    const reportFileName = `test-run-report-${reportFileSuffix}.html`;
    const playwrightReportFileName = `playwright-report-${reportFileSuffix}.html`;
    const testRunReportPath = path.join(reportDir, reportFileName);
    const sourceReportPath = latestReportPath(
      reportDir,
      runId,
      reportFileName,
    );

    if (!fs.existsSync(playwrightReportPath) || !sourceReportPath) return;

    if (sourceReportPath !== testRunReportPath) {
      fs.copyFileSync(sourceReportPath, testRunReportPath);
    }
    const standaloneSummaryPath = path.join(
      path.dirname(playwrightReportPath),
      reportFileName,
    );
    fs.copyFileSync(sourceReportPath, standaloneSummaryPath);
    const timestampedPlaywrightReportPath = path.join(
      path.dirname(playwrightReportPath),
      playwrightReportFileName,
    );
    fs.copyFileSync(playwrightReportPath, timestampedPlaywrightReportPath);
    const reportVersion = Math.floor(fs.statSync(sourceReportPath).mtimeMs);
    const reportHref = `./${reportFileName}?v=${reportVersion}`;

    const playwrightReport = fs.readFileSync(playwrightReportPath, 'utf8');
    const reportButton = `<a id="standalone-summary-link" href="${reportHref}" target="_blank" rel="noopener" style="position:fixed;top:64px;right:24px;z-index:2147483647;display:inline-flex;align-items:center;justify-content:center;padding:9px 14px;border:1px solid #3978c5;border-radius:7px;background:#1d4e89;color:#fff;font:600 13px/1.3 system-ui,-apple-system,'Segoe UI',sans-serif;text-decoration:none;box-shadow:0 2px 8px #0005">ดู report html</a>`;
    const withoutExistingButtons = playwrightReport
      .replace(/<a id="standalone-report-link"[\s\S]*?<\/a>/g, '')
      .replace(/<a id="standalone-summary-link"[\s\S]*?<\/a>/g, '');
    if (!withoutExistingButtons.includes('</body>')) {
      throw new Error(`Could not add report link: ${playwrightReportPath} has no closing body tag`);
    }
    const reportWithButton = withoutExistingButtons.replace(
      '</body>',
      `${reportButton}</body>`,
    );
    fs.writeFileSync(playwrightReportPath, reportWithButton);

    const html = `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Playwright Test Report</title>
  <style>
    *{box-sizing:border-box}body{margin:0;background:#f4f6f8;color:#16212e;font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}.toolbar{height:58px;padding:10px 18px;display:flex;align-items:center;background:#fff;border-bottom:1px solid #dce2e9}.title{font-weight:700}iframe{display:block;width:100%;height:calc(100vh - 58px);border:0;background:#fff}
  </style>
</head>
<body>
  <header class="toolbar">
    <div class="title">Playwright Test Report</div>
  </header>
  <iframe src="./playwright-html/${playwrightReportFileName}" title="Playwright test results"></iframe>
</body>
</html>
`;

    fs.writeFileSync(path.join(reportDir, `index-${reportFileSuffix}.html`), html);
    fs.writeFileSync(path.join(reportDir, 'index.html'), html);
  }
}

module.exports = ReportLinksReporter;
