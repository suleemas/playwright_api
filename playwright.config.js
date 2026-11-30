/** @type {import('@playwright/test').PlaywrightTestConfig} */
const isCi = process.env.CI === 'true';
const {
  createReportIdentifiers,
  getReportRunId,
} = require('./report/report-run-id');
const reportIdentifiers = createReportIdentifiers();
process.env.PLAYWRIGHT_RUN_ID ||= reportIdentifiers.runId;
process.env.PLAYWRIGHT_REPORT_SUFFIX ||= reportIdentifiers.fileSuffix;
const runId = getReportRunId();
const outputDir = `test-results/${runId}`;

const reporters = [
  ['./report/custom-reporter.js'],
  ['./html-reporter.js'],
  ['list'],
  ['html', { outputFolder: `playwright-report/${runId}/playwright-html`, open: 'never' }],
  ['./report/report-links-reporter.js'],
];

// CI keeps every matrix cell's XML, traces, and HTML report in its own directory.
if (isCi) {
  reporters.push(
    ['junit', { outputFile: `${outputDir}/junit.xml` }],
  );
}

const config = {
  testDir: '.',
  testMatch: ['**/testcases/**/*.spec.js'],
  timeout: 30000,
  workers: 1,
  retries: isCi ? 1 : 0,
  outputDir,
  reporter: reporters,
  use: {
    trace: 'on-first-retry',
  },
};

module.exports = config;
