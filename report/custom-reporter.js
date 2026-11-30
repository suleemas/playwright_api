const path = require('path');
const fs = require('fs');
const {
  clearRunAssertionReport,
  writeRunAssertionReport,
} = require('./expect-report');
const {
  getReportFileSuffix,
  getReportRunId,
} = require('./report-run-id');

function getApiResponseAttachments(attachments = []) {
  return attachments
    .filter((attachment) => attachment.name.startsWith('API Response - '))
    .map((attachment) => {
      const body = attachment.body
        ?? (attachment.path ? fs.readFileSync(attachment.path) : null);
      if (body === null) {
        throw new Error(`API response attachment "${attachment.name}" has no body`);
      }

      return JSON.parse(Buffer.isBuffer(body) ? body.toString('utf8') : String(body));
    });
}

class CustomReporter {
  constructor() {
    this.printedFiles = new Set();
    this.startedAt = Date.now();
    this.testResults = new Map();
    this.reportCleared = false;
  }

  onTestBegin(test) {
    if (!this.reportCleared) {
      clearRunAssertionReport();
      this.reportCleared = true;
    }

    const filePath = test.location.file;

    if (this.printedFiles.has(filePath)) {
      return;
    }

    this.printedFiles.add(filePath);
    const fileName = path.basename(filePath);
    const fileTitle = fileName.replace(/\.spec\.js$/, '');
    const title = fileTitle.toUpperCase();

    process.stdout.write('\n');
    process.stdout.write(`========== ${title} ==========\n`);
    process.stdout.write('\n');
  }

  onTestEnd(test, result) {
    const attempt = {
      status: result.status,
      retry: result.retry,
      duration: result.duration,
      errors: result.errors || [],
      steps: result.steps || [],
      apiResponses: getApiResponseAttachments(result.attachments),
    };
    const existing = this.testResults.get(test.id);
    const attempts = existing ? [...existing.attempts, attempt] : [attempt];
    this.testResults.set(test.id, {
      testId: test.id,
      title: test.title,
      titlePath: typeof test.titlePath === 'function' ? test.titlePath() : [test.title],
      file: path.relative(process.cwd(), test.location.file),
      attempts,
    });

    const reportPath = writeRunAssertionReport(
      [...this.testResults.values()],
      this.startedAt,
    );
    if (!reportPath || !result.attachments) return;

    result.attachments.push({
      name: 'Test Run HTML Report',
      contentType: 'text/html',
      path: reportPath,
    });
  }

  onEnd() {
    if (this.testResults.size === 0) return;

    const reportPath = writeRunAssertionReport(
      [...this.testResults.values()],
      this.startedAt,
    );
    if (reportPath) {
      const htmlReportDir = path.join(
        process.cwd(),
        'playwright-report',
        getReportRunId(),
      );
      fs.mkdirSync(htmlReportDir, { recursive: true });
      const reportFileSuffix = getReportFileSuffix();
      const reportCopyPath = path.join(
        htmlReportDir,
        `test-run-report-${reportFileSuffix}.html`,
      );
      fs.copyFileSync(reportPath, reportCopyPath);
      process.stdout.write(`\nHTML test report: ${path.relative(process.cwd(), reportPath)}\n`);
      process.stdout.write(`Playwright report copy: ${path.relative(process.cwd(), reportCopyPath)}\n`);
    }
  }

}

module.exports = CustomReporter;