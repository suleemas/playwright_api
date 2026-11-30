function formatTimestamp(date = new Date()) {
  const pad = (value, length = 2) => String(value).padStart(length, '0');
  return [
    pad(date.getDate()),
    pad(date.getMonth() + 1),
    date.getFullYear(),
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
    pad(date.getMilliseconds(), 3),
  ].join('-');
}

function createReportIdentifiers() {
  const suite = process.env.TEST_SUITE || 'playwright';
  const environment = process.env.env || 'dev';
  const uniqueSuffix = `${formatTimestamp()}-${process.pid}`;
  return {
    runId: process.env.CI === 'true'
      ? `${suite}-${environment}`
      : `${suite}-${environment}-${uniqueSuffix}`,
    fileSuffix: `${environment.toUpperCase()}-${uniqueSuffix}`,
  };
}

function getReportRunId() {
  return process.env.PLAYWRIGHT_RUN_ID || createReportIdentifiers().runId;
}

function getReportFileSuffix() {
  return process.env.PLAYWRIGHT_REPORT_SUFFIX || createReportIdentifiers().fileSuffix;
}

module.exports = {
  createReportIdentifiers,
  getReportRunId,
  getReportFileSuffix,
};
