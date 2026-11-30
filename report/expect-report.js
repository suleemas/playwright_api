const { expect: playwrightExpect, test } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const {
  getReportFileSuffix,
  getReportRunId,
} = require('./report-run-id');

const sensitiveKeys = new Set([
  'access_token',
  'refresh_token',
  'id_token',
  'client_secret',
  'password',
  'confirm_password',
  'authorization',
]);

let assertionResults = [];
let currentEndpoint = null;
let currentResponse = null;

const runId = getReportRunId();
const reportFileSuffix = getReportFileSuffix();
const reportDir = path.join(process.cwd(), 'test-results', runId);
const reportJsonlPath = path.join(
  reportDir,
  `assertion-results-${reportFileSuffix}.jsonl`,
);
const runReportPath = path.join(
  reportDir,
  `test-run-report-${reportFileSuffix}.html`,
);

fs.mkdirSync(reportDir, { recursive: true });

function setAssertionEndpoint(response, methodOverride, context = {}) {
  if (!response) {
    currentEndpoint = null;
    currentResponse = null;
    return;
  }

  const isSameResponse = currentResponse === response;
  let url = null;
  let method = methodOverride || null;
  try {
    if (typeof response.url === 'function') url = response.url();
  } catch {
    url = null;
  }

  if (!url && typeof response.url === 'string') url = response.url;
  if (!method && isSameResponse) method = currentEndpoint?.method;
  currentResponse = response;
  currentEndpoint = {
    url: url || 'Unknown endpoint',
    method: method || 'UNKNOWN',
    ...(context.requestBody === undefined
      ? (isSameResponse && currentEndpoint?.requestBody !== undefined
        ? { requestBody: currentEndpoint.requestBody }
        : {})
      : { requestBody: context.requestBody }),
    ...(context.responseBody === undefined
      ? (isSameResponse && currentEndpoint?.responseBody !== undefined
        ? { responseBody: currentEndpoint.responseBody }
        : {})
      : { responseBody: context.responseBody }),
  };
}

function sourceLocation(skipFrames = 0) {
  const stack = new Error().stack || '';
  const reportFile = __filename.replace(/\\/g, '/');
  let skippedFrames = 0;

  for (const line of stack.split('\n').slice(1)) {
    const match = line.match(/(?:at\s+(?:.*?\s+\()?)(.*?):(\d+):(\d+)\)?$/);
    if (!match) continue;

    const file = match[1].replace(/\\/g, '/');
    if (file === reportFile || file.includes('/node_modules/')) continue;
    if (skippedFrames < skipFrames) {
      skippedFrames += 1;
      continue;
    }

    let relativeFile = file;
    const workspacePrefix = `${process.cwd().replace(/\\/g, '/')}/`;
    if (file.startsWith(workspacePrefix)) {
      relativeFile = file.slice(workspacePrefix.length);
    } else {
      relativeFile = file.split('/').pop() || file;
    }

    return {
      file: relativeFile,
      line: Number(match[2]),
      column: Number(match[3]),
      display: `${relativeFile}:${match[2]}`,
    };
  }

  return { file: null, line: null, column: null, display: 'Unknown source' };
}

function redactText(value) {
  const text = String(value).replace(/[\u001B\u009B]\[[0-?]*[ -/]*[@-~]/g, '');
  if (text.length > 80 && /^[A-Za-z0-9_-]+$/.test(text)) return '[REDACTED_TOKEN_PART]';

  return text
    .replace(/\beyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[REDACTED_JWT]')
    .replace(
      /("(?:access_token|refresh_token|id_token|client_secret|password|confirm_password|authorization)"\s*:\s*")[^"]*(")/gi,
      '$1[REDACTED]$2',
    );
}

function valueForReport(value, seen = new WeakSet()) {
  if (value === undefined) return '[undefined]';
  if (value === null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return redactText(value);
  if (typeof value === 'bigint') return `${value}n`;
  if (typeof value === 'function') return `[Function ${value.name || 'anonymous'}]`;
  if (value instanceof Error) return { name: value.name, message: redactText(value.message) };
  if (Buffer.isBuffer(value)) return `[Buffer: ${value.length} bytes]`;
  if (seen.has(value)) return '[Circular]';

  seen.add(value);
  if (Array.isArray(value)) return value.map((item) => valueForReport(item, seen));

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      sensitiveKeys.has(key.toLowerCase()) ? '[REDACTED]' : valueForReport(item, seen),
    ]),
  );
}

function expectedValueLabel(matcher) {
  const method = String(matcher).split('.').pop();
  const labels = {
    toBeTruthy: true,
    toBeFalsy: false,
    toBeDefined: 'ต้องไม่ใช่ undefined',
    toBeUndefined: 'ต้องเป็น undefined',
    toBeNull: null,
    toBeNaN: '[NaN]',
  };
  return Object.prototype.hasOwnProperty.call(labels, method)
    ? labels[method]
    : '[no explicit expected value]';
}

function expectedValueForMatcher(matcher, expected) {
  const method = String(matcher).split('.').pop();
  if (expected.length === 0) return expectedValueLabel(matcher);

  const value = expected.length === 1 ? valueForReport(expected[0]) : valueForReport(expected);
  const comparisons = {
    toBeGreaterThan: '>',
    toBeGreaterThanOrEqual: '>=',
    toBeLessThan: '<',
    toBeLessThanOrEqual: '<=',
  };

  if (comparisons[method]) {
    return `${comparisons[method]} ${formatValue(value)}`;
  }
  if (method === 'toHaveLength') {
    return `length = ${formatValue(value)}`;
  }
  if (method === 'toContain') {
    return `contains ${formatValue(value)}`;
  }
  if (method === 'toHaveProperty') {
    return `has property ${formatValue(value)}`;
  }

  return value;
}

function endpointForAssertion(status) {
  if (!currentEndpoint) return null;

  const endpoint = {
    url: currentEndpoint.url,
    method: currentEndpoint.method,
  };
  if (status !== 'failed') return endpoint;

  if (currentEndpoint.requestBody !== undefined) {
    endpoint.requestBody = valueForReport(currentEndpoint.requestBody);
  }
  if (currentEndpoint.responseBody !== undefined) {
    endpoint.responseBody = valueForReport(currentEndpoint.responseBody);
  }
  return endpoint;
}

function recordAssertion(actual, message, matcher, expected, status, error, source) {
  const result = {
    assertion: message || null,
    matcher,
    source,
    endpoint: endpointForAssertion(status),
    expected: expectedValueForMatcher(matcher, expected),
    actual: valueForReport(actual),
    status,
    ...(error ? { error: redactText(error.message) } : {}),
  };

  assertionResults.push(result);

  let testInfo;
  try {
    testInfo = test.info();
  } catch {
    return;
  }

  const details = testCaseDetails(testInfo);
  fs.appendFileSync(reportJsonlPath, `${JSON.stringify({
    testId: testInfo.testId,
    retry: testInfo.retry,
    suite: details.suite,
    testCase: details.testCase,
    ...result,
  })}\n`);
}

function proxiedMatchers(target, actual, message, source, modifiers = []) {
  return new Proxy(target, {
    get(object, property, receiver) {
      const value = Reflect.get(object, property, receiver);
      if (typeof value === 'function') {
        return (...expected) => {
          const matcher = [...modifiers, String(property)].join('.');
          try {
            const result = value.apply(object, expected);
            if (result && typeof result.then === 'function') {
              return result.then(
                (resolved) => {
                  recordAssertion(actual, message, matcher, expected, 'passed', null, source);
                  return resolved;
                },
                (error) => {
                  recordAssertion(actual, message, matcher, expected, 'failed', error, source);
                  throw error;
                },
              );
            }
            recordAssertion(actual, message, matcher, expected, 'passed', null, source);
            return result;
          } catch (error) {
            recordAssertion(actual, message, matcher, expected, 'failed', error, source);
            throw error;
          }
        };
      }
      if (value && typeof value === 'object') {
        return proxiedMatchers(value, actual, message, source, [...modifiers, String(property)]);
      }
      return Reflect.get(object, property, receiver);
    },
  });
}

function expect(actual, message, skipSourceFrames = 0) {
  return proxiedMatchers(
    playwrightExpect(actual, message),
    actual,
    message,
    sourceLocation(skipSourceFrames),
  );
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatValue(value) {
  if (typeof value === 'string') return value;
  return JSON.stringify(value, null, 2);
}

function apiFailureReason(check) {
  const body = check?.endpoint?.responseBody;
  if (!body || typeof body !== 'object') return null;

  const candidates = [
    body.message,
    body.error?.message,
    body.data?.message,
    body.data?.error?.message,
  ];
  const message = candidates.find((candidate) => (
    typeof candidate === 'string' && candidate.trim() !== ''
  ));

  return message || null;
}

function renderApiFailureDetails(check, index) {
  if (
    check.endpoint?.requestBody === undefined
    && check.endpoint?.responseBody === undefined
  ) {
    return '';
  }

  const reason = check.status === 'failed' ? apiFailureReason(check) : null;
  const request = check.endpoint.requestBody === undefined
    ? ''
    : `<details><summary>Request body ที่ส่ง</summary><pre id="request-${index}">${escapeHtml(formatValue(check.endpoint.requestBody))}</pre></details>`;
  const endpointName = String(check.endpoint?.url || '')
    .split('?')[0]
    .split('/')
    .pop() || 'API';
  const response = check.endpoint.responseBody === undefined
    ? ''
    : `<details open><summary>Response body จาก ${escapeHtml(endpointName)}</summary><pre id="response-${index}">${escapeHtml(formatValue(check.endpoint.responseBody))}</pre></details>`;

  return `<div class="api-response-detail">
    ${reason ? `<div><b>API reason:</b> <code>${escapeHtml(reason)}</code></div>` : ''}
    ${request}
    ${response}
  </div>`;
}

function renderApiResponses(responses = []) {
  if (responses.length === 0) return '';

  const responseMarkup = responses.map((response, index) => {
    const request = response.requestBody === undefined
      ? ''
      : `<details open><summary>Request body ที่ส่ง</summary><pre id="api-request-${index}" class="ev">${escapeHtml(formatValue(response.requestBody))}</pre></details>`;
    return `<details open>
    <summary>${escapeHtml(response.step || 'API response')} — HTTP ${escapeHtml(response.httpStatus)}</summary>
    <div class="assertion-meta">
      <span>Method: <code>${escapeHtml(response.method)}</code></span>
      <span>Endpoint: <code>${escapeHtml(response.endpoint)}</code></span>
    </div>
    ${request}
    <pre class="ev">${escapeHtml(formatValue(response.responseBody))}</pre>
  </details>`;
  }).join('');

  return `<section class="api-response-logs"><b>API responses (ไม่มี assertion)</b>${responseMarkup}</section>`;
}

function fullTestCaseName(testInfo) {
  if (typeof testInfo.titlePath === 'function') {
    return testInfo.titlePath().filter(Boolean).join(' › ');
  }
  return testInfo.title;
}

function testCaseDetails(testInfo) {
  const titlePath = typeof testInfo.titlePath === 'function'
    ? testInfo.titlePath().filter(Boolean)
    : [];
  const normalizedPath = titlePath.filter((title) =>
    !title.endsWith('.spec.js') && !title.includes('/testcases/'),
  );

  if (normalizedPath.length > 1) {
    return {
      suite: normalizedPath.slice(0, -1).join(' › '),
      testCase: normalizedPath[normalizedPath.length - 1],
    };
  }

  return {
    suite: 'API',
    testCase: testInfo.title || fullTestCaseName(testInfo),
  };
}

function renderHtmlReport(testCase, checks, summary, suite = 'API') {
  return `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(suite)} Assertion Report</title>
  <style>
    :root { color-scheme: light; font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
    body { margin: 0; background: #f6f8fb; color: #172033; }
    main { max-width: 1500px; margin: 0 auto; padding: 32px; }
    header { background: linear-gradient(135deg, #1b4db3, #275ed0); color: #fff; border-radius: 14px; padding: 28px; box-shadow: 0 12px 30px #183b8326; }
    h1 { margin: 0 0 16px; font-size: 25px; }
    .test-case { margin: 0; font-size: 16px; line-height: 1.55; word-break: break-word; }
    .test-case strong { display: block; font-size: 12px; letter-spacing: .08em; opacity: .75; text-transform: uppercase; }
    .summary { display: flex; gap: 12px; flex-wrap: wrap; margin: 20px 0; }
    .metric { background: #fff; border-radius: 10px; box-shadow: 0 3px 12px #17203312; min-width: 105px; padding: 14px 18px; }
    .metric span { color: #64748b; display: block; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    .metric strong { display: block; font-size: 24px; margin-top: 4px; }
    .metric.passed strong { color: #16803a; }
    .metric.failed strong { color: #bd1e2d; }
    .table-wrap { background: #fff; border-radius: 14px; box-shadow: 0 3px 12px #17203312; overflow: auto; }
    code { color: #7c3a00; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
    pre { background: #f8fafc; border: 1px solid #e7ebf0; border-radius: 6px; font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; margin: 0; overflow: auto; padding: 8px; white-space: pre-wrap; word-break: break-word; }
    .assertion-list { display: grid; gap: 10px; }
    .assertion-card { background: #fff; border: 1px solid #e6eaf1; border-left: 4px solid #16803a; border-radius: 8px; display: grid; gap: 9px; padding: 12px; }
    .assertion-card.failed { border-left-color: #bd1e2d; }
    .assertion-head { align-items: flex-start; display: flex; gap: 10px; justify-content: space-between; }
    .assertion-title { font-weight: 650; overflow-wrap: anywhere; white-space: pre-line; }
    .assertion-meta { color: #64748b; display: flex; flex-wrap: wrap; font-size: 12px; gap: 6px 12px; }
    .assertion-values { display: grid; gap: 8px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .assertion-value { background: #f8fafc; border-radius: 6px; min-width: 0; padding: 8px 10px; }
    .assertion-value code { display: block; overflow-wrap: anywhere; white-space: pre-wrap; }
    .value-label { color: #64748b; display: block; font-size: 11px; font-weight: 750; text-transform: uppercase; }
    .pill { border-radius: 999px; display: inline-flex; font-size: 11px; font-weight: 800; padding: 4px 9px; white-space: nowrap; }
    .pill.pass { background: #dcfce7; color: #166534; }
    .pill.fail { background: #fee2e2; color: #991b1b; }
    .assertion-endpoint { overflow-wrap: anywhere; }
    details { margin-top: 6px; } summary { color: #315ca8; cursor: pointer; font-size: 12px; }
    @media (max-width: 650px) { .assertion-values { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>${escapeHtml(suite)} Assertion Report</h1>
      <p class="test-case"><strong>Suite</strong>${escapeHtml(suite)}</p>
      <p class="test-case"><strong>Test case</strong>${escapeHtml(testCase)}</p>
    </header>
    <section class="summary" aria-label="Assertion summary">
      <div class="metric"><span>Total checks</span><strong>${summary.total}</strong></div>
      <div class="metric passed"><span>Passed</span><strong>${summary.passed}</strong></div>
      <div class="metric failed"><span>Failed</span><strong>${summary.failed}</strong></div>
    </section>
    <section class="table-wrap">${renderCheckTable(checks)}</section>
  </main>
</body>
</html>`;
}

async function attachAssertionReport() {
  const checks = assertionResults;
  assertionResults = [];
  currentEndpoint = null;
  if (checks.length === 0) return;

  const passed = checks.filter((check) => check.status === 'passed').length;
  const failed = checks.length - passed;
  try {
    const testInfo = test.info();
    const testCase = fullTestCaseName(testInfo);
    const { suite, testCase: standaloneTestCase } = testCaseDetails(testInfo);
    const summary = { total: checks.length, passed, failed };
    await testInfo.attach(`Assertion Report — ${suite} — ${standaloneTestCase}`, {
      body: Buffer.from(renderHtmlReport(standaloneTestCase, checks, summary, suite)),
      contentType: 'text/html',
    });
  } catch {
    // Assertion helpers can also be imported outside a Playwright test.
  }
}

function clearRunAssertionReport() {
  fs.mkdirSync(reportDir, { recursive: true });
  if (fs.existsSync(reportJsonlPath)) fs.unlinkSync(reportJsonlPath);
  if (fs.existsSync(runReportPath)) fs.unlinkSync(runReportPath);
}

function resultErrorMessage(errors = []) {
  return errors
    .map((error) => {
      const rawMessage = error?.message || error?.value || String(error);
      const message = String(valueForReport(rawMessage))
        .split('\n')
        .map((line) => line.trim())
        .find(Boolean) || 'Unknown error';
      const location = errorLocation(error);
      const name = error?.name && !message.startsWith(`${error.name}:`)
        ? `${error.name}: `
        : '';
      return `${name}${message}${location ? `\nAt: ${location}` : ''}`;
    })
    .filter(Boolean)
    .join('\n');
}

function errorLocation(error) {
  const location = error?.location;
  if (location?.file && location.line) {
    return `${location.file}:${location.line}${location.column ? `:${location.column}` : ''}`;
  }

  const stack = error?.stack || error?.message || '';
  const match = String(stack).match(/(?:at\s+.*?\s+\()?(.+?):(\d+):(\d+)\)?/);
  return match ? `${match[1]}:${match[2]}:${match[3]}` : null;
}

function renderTestErrors(errors = [], idPrefix = 'error') {
  if (!errors.length) return '';

  const errorCards = errors.map((error, index) => {
    const rawMessage = error?.message || error?.value || String(error);
    const message = String(valueForReport(rawMessage))
      .split('\n')
      .map((line) => line.trim())
      .find(Boolean) || 'Unknown error';
    const name = error?.name || 'Error';
    const location = errorLocation(error);
    const stack = error?.stack || rawMessage;
    return `<article class="runtime-error">
      <div class="runtime-error-title">${escapeHtml(name)}</div>
      <pre>${escapeHtml(message)}</pre>
      ${location ? `<div class="assertion-meta">ตำแหน่ง: <code>${escapeHtml(location)}</code></div>` : ''}
      <details><summary>ดู stack trace</summary><pre id="${idPrefix}-${index}">${escapeHtml(valueForReport(stack))}</pre></details>
    </article>`;
  }).join('');

  return `<div class="runtime-errors"><b>เกิดข้อผิดพลาดระหว่างรัน</b>${errorCards}</div>`;
}

function renderTestSteps(steps = []) {
  if (!steps.length) return '<p class="muted">Playwright step detail is not available for this test.</p>';

  return `<ol class="steps">${steps.map((step) => {
    const failed = Boolean(step.error);
    const error = failed
      ? `<pre class="ev">${escapeHtml(resultErrorMessage([step.error]))}</pre>`
      : '';
    const nested = renderTestSteps(step.steps || []);
    const duration = Number.isFinite(step.duration) ? `${step.duration} ms` : '';
    return `<li><span class="dot ${failed ? 'bad' : 'ok'}"></span><span>${escapeHtml(step.title || 'Step')}${duration ? ` <small>${duration}</small>` : ''}${error}${step.steps?.length ? nested : ''}</span></li>`;
  }).join('')}</ol>`;
}

function testCaseId(title) {
  return String(title).match(/\bTC[_-]?\d+(?:\.\d+)?\b/i)?.[0] || '—';
}

function numberedTestCaseId(id) {
  const match = id.match(/\bTC[_-]?(\d+(?:\.\d+)?)\b/i);
  if (!match) return id;
  const [whole, fraction] = match[1].split('.');
  const number = Number(whole);
  return `TC_${fraction === undefined ? number : `${number}.${fraction}`}`;
}

function statusLabel(status) {
  const labels = {
    passed: 'ผ่าน',
    flaky: 'ผ่านหลัง retry',
    failed: 'ไม่ผ่าน',
    timedOut: 'หมดเวลา',
    skipped: 'ข้าม',
    interrupted: 'หยุดก่อนจบ',
  };
  return labels[status] || status;
}

function statusClass(status) {
  if (status === 'passed') return 'pass';
  if (status === 'flaky') return 'warn';
  if (status === 'skipped') return 'skip';
  return 'fail';
}

function assertionValuePreview(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return `Array (${value.length} items)`;
  if (value && typeof value === 'object') {
    const keys = Object.keys(value);
    const visibleKeys = keys.slice(0, 4).join(', ');
    return `Object (${keys.length} ${keys.length === 1 ? 'key' : 'keys'}${visibleKeys ? `: ${visibleKeys}${keys.length > 4 ? ', …' : ''}` : ''})`;
  }
  const formatted = formatValue(value);
  return formatted.length > 180 ? `${formatted.slice(0, 177)}...` : formatted;
}

function renderAssertionValue(label, value, id, footer = '') {
  const fullValue = formatValue(value);
  const needsDetails = value && typeof value === 'object';
  return `<div class="assertion-value">
    <span class="value-label">${label}</span>
    <code>${escapeHtml(assertionValuePreview(value))}</code>
    ${needsDetails ? `<details><summary>ดูค่าเต็ม</summary><pre id="${id}">${escapeHtml(fullValue)}</pre></details>` : ''}
    ${footer}
  </div>`;
}

function assertionOutcome(check) {
  const method = String(check.matcher).split('.').pop();
  const passed = check.status === 'passed';
  const actual = assertionValuePreview(check.actual);
  const expected = assertionValuePreview(check.expected);
  const comparisons = {
    toBeGreaterThan: '>',
    toBeGreaterThanOrEqual: '>=',
    toBeLessThan: '<',
    toBeLessThanOrEqual: '<=',
  };

  if (method === 'toBeTruthy') {
    return `Actual ${passed ? 'เป็น' : 'ไม่เป็น'} truthy (${passed ? 'ผ่าน' : 'ไม่ผ่าน'}เงื่อนไข)`;
  }
  if (method === 'toBeFalsy') {
    return `Actual ${passed ? 'เป็น' : 'ไม่เป็น'} falsy (${passed ? 'ผ่าน' : 'ไม่ผ่าน'}เงื่อนไข)`;
  }
  if (comparisons[method]) {
    const operand = String(check.expected).replace(/^(>=|<=|>|<)\s*/, '');
    return `${actual} ${comparisons[method]} ${operand} (${passed ? 'ผ่าน' : 'ไม่ผ่าน'})`;
  }
  if (method === 'toHaveLength') {
    return `ความยาว ${actual}; คาดหวัง ${String(check.expected)} ${passed ? '✓' : '✗'}`;
  }
  if (['toBe', 'toEqual', 'toStrictEqual'].includes(method)) {
    return `Actual ${passed ? 'ตรงกับ' : 'ไม่ตรงกับ'} Expected`;
  }
  return `ผลตรวจ: ${passed ? 'ผ่านเงื่อนไข' : 'ไม่ผ่านเงื่อนไข'} (${check.matcher})`;
}

function renderRunReport(testResults, startedAt) {
  const assertionLines = fs.existsSync(reportJsonlPath)
    ? fs.readFileSync(reportJsonlPath, 'utf8').split('\n').filter(Boolean)
    : [];
  const assertions = assertionLines.map((line) => JSON.parse(line));
  const testsById = new Map();

  assertions.forEach((assertion) => {
    const key = `${assertion.testId || `${assertion.suite}\n${assertion.testCase}`}#${assertion.retry || 0}`;
    if (!testsById.has(key)) testsById.set(key, []);
    testsById.get(key).push(assertion);
  });

  const tests = testResults.map((testResult) => {
    const attempts = testResult.attempts || [];
    const lastAttempt = attempts.at(-1) || testResult;
    const earlierFailure = attempts.slice(0, -1).some((attempt) =>
      ['failed', 'timedOut', 'interrupted'].includes(attempt.status),
    );
    const status = lastAttempt.status === 'passed' && earlierFailure
      ? 'flaky'
      : lastAttempt.status;
    const retry = lastAttempt.retry || 0;
    const key = `${testResult.testId}#${retry}`;
    const checks = testsById.get(key) || [];
    const matchedResponses = new Set();
    for (const response of lastAttempt.apiResponses || []) {
      const matchingCheck = checks.find(
        (check) => check.assertion === `${response.step}: HTTP status`,
      );
      if (matchingCheck) {
        matchingCheck.endpoint = {
          ...matchingCheck.endpoint,
          ...(response.requestBody === undefined
            ? {}
            : { requestBody: valueForReport(response.requestBody) }),
          responseBody: valueForReport(response.responseBody),
        };
        matchedResponses.add(response);
      }
    }
    const unmatchedResponses = (lastAttempt.apiResponses || [])
      .filter((response) => !matchedResponses.has(response));
    const errors = lastAttempt.errors || [];
    const title = testResult.title;

    return {
      ...testResult,
      ...lastAttempt,
      title,
      status,
      checks,
      apiResponses: unmatchedResponses,
      errors,
      errorMessage: resultErrorMessage(errors),
      duration: attempts.reduce((sum, attempt) => sum + (attempt.duration || 0), 0),
      attempts,
    };
  });

  const testCaseOccurrences = new Map();
  for (const item of tests) {
    const id = testCaseId(item.title);
    const key = `${item.file || 'Unknown test file'}\n${id.toUpperCase()}`;
    const occurrence = (testCaseOccurrences.get(key) || 0) + 1;
    testCaseOccurrences.set(key, occurrence);
    item.reportTestCaseId = occurrence === 1
      ? id
      : `${numberedTestCaseId(id)}.${occurrence - 1}`;
  }

  const total = tests.length;
  const skipped = tests.filter((item) => item.status === 'skipped').length;
  const passed = tests.filter((item) => ['passed', 'flaky'].includes(item.status)).length;
  const flaky = tests.filter((item) => item.status === 'flaky').length;
  const failed = tests.filter((item) => ['failed', 'timedOut', 'interrupted'].includes(item.status)).length;
  const runnable = total - skipped;
  const passRate = runnable ? (passed / runnable) * 100 : 0;
  const runDuration = Math.max(0, Date.now() - startedAt);
  const environment = process.env.env || 'dev';
  const serviceName = testResults[0]?.file?.match(/testcases[\\/]+([^\\/]+)/)?.[1];
  const serviceLabels = { company: 'CompanyStore', sso: 'SSO', uso: 'USO' };
  const suiteName = process.env.TEST_SUITE
    || serviceLabels[serviceName]
    || serviceName
    || 'Playwright';
  const downloadFileName = `test-run-${serviceName || 'playwright'}-${environment}.html`;
  const circumference = 289;
  const passDash = (circumference * passRate) / 100;

  const groups = new Map();
  tests.forEach((item) => {
    const group = item.file || 'Unknown test file';
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(item);
  });
  const groupMarkup = [...groups.entries()].map(([name, items]) => {
    const groupPassed = items.filter((item) => ['passed', 'flaky'].includes(item.status)).length;
    const groupFailed = items.length - groupPassed - items.filter((item) => item.status === 'skipped').length;
    const denominator = items.length || 1;
    return `<div class="grow"><div>${escapeHtml(path.basename(name))}<small>${escapeHtml(name)}</small></div><div class="bar"><span style="width:${(groupPassed / denominator) * 100}%"></span><i style="width:${(groupFailed / denominator) * 100}%"></i></div><div class="n">${groupPassed} / ${items.length}</div></div>`;
  }).join('');

  const failedTests = tests.filter((item) => ['failed', 'timedOut', 'interrupted'].includes(item.status));
  const issueMarkup = failedTests.length
    ? failedTests.map((item) => {
      const failedCheck = item.checks.find((check) => check.status === 'failed');
      const reason = apiFailureReason(failedCheck);
      const actual = reason
        ? `HTTP ${assertionValuePreview(failedCheck.actual)} — ${reason}`
        : failedCheck?.actual === undefined
        ? item.errorMessage || 'Test failed without an error message.'
        : assertionValuePreview(failedCheck.actual);
      const expected = failedCheck
        ? assertionValuePreview(failedCheck.expected)
        : 'ไม่ได้ถึงขั้นตรวจ assertion — เกิด runtime error';
      const assertionDetails = failedCheck
        ? `<div class="failure-cause"><b>Assertion ที่ไม่ผ่าน</b><div>${escapeHtml(failedCheck.assertion || 'ไม่ระบุชื่อ assertion')}</div><div class="assertion-meta"><span>Matcher: <code>${escapeHtml(failedCheck.matcher || 'ไม่ระบุ')}</code></span><span>Source: <code>${escapeHtml(failedCheck.source?.display || 'ไม่ระบุ')}</code></span></div>${failedCheck.error ? `<pre>${escapeHtml(failedCheck.error)}</pre>` : ''}</div>`
        : '';
      const runtimeErrors = renderTestErrors(item.errors, `issue-${item.reportTestCaseId}`);
      return `<article class="issue">
        <span class="pill fail">${escapeHtml(statusLabel(item.status))}</span>
        <h3>${escapeHtml(item.title)}</h3>
        <div class="tcs"><span class="pill tc">${escapeHtml(item.reportTestCaseId)}</span></div>
        ${assertionDetails}
        <p><b>Expected:</b></p><div class="ev">${escapeHtml(expected)}</div>
        <p><b>Actual / error:</b></p><div class="ev">${escapeHtml(actual)}</div>
        ${runtimeErrors}
        <p class="muted">${escapeHtml(item.file || '')}</p>
      </article>`;
    }).join('')
    : '<p class="muted">รอบนี้ไม่มี test ที่ fail</p>';

  const renderTestRow = (item) => {
    const failedCheck = item.checks.find((check) => check.status === 'failed');
    const isPassed = item.status === 'passed' || item.status === 'flaky';
    const actual = failedCheck
      ? assertionValuePreview(failedCheck.actual)
      : item.errorMessage || (isPassed ? `ตรงตามเงื่อนไข (${item.checks.length} assertions ผ่าน)` : 'ไม่มี assertion detail');
    const expected = failedCheck
      ? assertionValuePreview(failedCheck.expected)
      : (isPassed
        ? `${item.checks.length} assertions ผ่าน`
        : 'ไม่ได้ถึงขั้นตรวจ assertion — ดู runtime error ด้านล่าง');
    const attempts = item.attempts.length > 1
      ? `<p class="muted">จำนวน attempt: ${item.attempts.length}</p>`
      : '';
    const checksMarkup = item.checks.length
      ? renderCheckTable(item.checks, item.testId || item.reportTestCaseId)
      : '<p class="muted">ไม่มี assertion ที่บันทึกผ่าน expect-report</p>';
    const stepMarkup = renderTestSteps(item.steps || []);
    const apiResponseMarkup = renderApiResponses(item.apiResponses || []);
    const errorMarkup = renderTestErrors(item.errors, `row-${item.reportTestCaseId}`);
    return `<tr class="test-row is-${statusClass(item.status)}" data-status="${escapeHtml(item.status)}">
      <td class="tc">${escapeHtml(item.reportTestCaseId)}</td>
      <td><b>${escapeHtml(item.title)}</b>
        <details><summary>ดู steps / assertions</summary>${attempts}${errorMarkup}${stepMarkup}${apiResponseMarkup}${checksMarkup}</details></td>
      <td><div class="ev">${escapeHtml(expected)}</div></td>
      <td><div class="ev">${escapeHtml(actual)}</div></td>
      <td><span class="pill ${statusClass(item.status)}">${escapeHtml(statusLabel(item.status))}</span></td>
      <td class="ms">${item.duration}</td>
    </tr>`;
  };
  const tableRows = [...groups.entries()].map(([file, items]) => `
    <tr class="spec-separator">
      <td colspan="6"><span>${escapeHtml(path.basename(file))}</span><code>${escapeHtml(file)}</code></td>
    </tr>
    ${items.map(renderTestRow).join('')}`).join('');

  const html = `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(suiteName)} — Test Execution Report</title>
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
    .toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}.filters{display:flex;flex-wrap:wrap;gap:6px}.filters button{font:inherit;font-size:13px;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:4px 14px;cursor:pointer}.filters button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}.tablebox{overflow:auto;background:var(--surface);border:1px solid var(--line);border-radius:10px}table{border-collapse:collapse;width:100%;min-width:920px;font-size:13.5px}th,td{text-align:left;vertical-align:top;padding:10px 12px;border-bottom:1px solid var(--line)}th{font-size:12px;text-transform:uppercase;color:var(--muted);background:var(--bg);position:sticky;top:0}tbody tr:last-child td{border-bottom:0}.spec-separator td{background:var(--accent-soft);border-top:2px solid var(--accent);border-bottom:1px solid var(--accent);padding:9px 12px}.spec-separator span{display:block;color:var(--accent);font-weight:750;font-size:13px}.spec-separator code{display:block;color:var(--muted);font:11.5px var(--mono);overflow-wrap:anywhere}td.tc{font:13px var(--mono);white-space:nowrap}td.ms{text-align:right;color:var(--muted);white-space:nowrap}.block{display:block}.muted{color:var(--muted);font-size:12px}.test-row.is-fail td.tc{box-shadow:inset 3px 0 var(--fail)}details{margin-top:6px}summary{cursor:pointer;color:var(--accent);font-size:12.5px}pre{white-space:pre-wrap;overflow-wrap:anywhere}.steps{list-style:none;padding-left:12px}.steps li{display:flex;gap:8px;align-items:flex-start;margin:5px 0}.dot{width:8px;height:8px;border-radius:50%;flex:none;margin-top:7px;background:var(--pass)}.dot.bad{background:var(--fail)}.dot.skip{background:var(--line)}.assertion-list{display:grid;gap:8px;margin-top:12px}.assertion-card{background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--pass);border-radius:8px;padding:12px;display:grid;gap:9px}.assertion-card.failed{border-left-color:var(--fail)}.assertion-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.assertion-title{font-weight:650;overflow-wrap:anywhere;white-space:pre-line}.assertion-meta{display:flex;flex-wrap:wrap;gap:6px 12px;color:var(--muted);font-size:12px}.assertion-values{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.assertion-value{min-width:0;background:var(--code-bg);border-radius:6px;padding:8px 10px}.assertion-value code{display:block;white-space:pre-wrap;overflow-wrap:anywhere}.value-label{display:block;font-size:11px;font-weight:750;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}    .assertion-value pre{max-height:300px;overflow:auto}.expected-outcome{border-top:1px solid var(--line);color:var(--muted);display:block;font-size:12px;margin-top:8px;padding-top:7px}.expected-outcome.pass{color:var(--pass)}.expected-outcome.fail{color:var(--fail)}.assertion-endpoint{overflow-wrap:anywhere}.status-text{font-weight:700}.status-text.passed{color:var(--pass)}.status-text.failed{color:var(--fail)}footer{font-size:13px;color:var(--muted)}@media(max-width:600px){.assertion-values{grid-template-columns:1fr}}
    .assertion-groups{display:grid;gap:10px;margin-top:12px}.assertion-group{border:1px solid var(--line);border-radius:8px;background:var(--surface);padding:10px 12px}.assertion-group-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;color:var(--ink);font-size:14px;font-weight:700}.assertion-group-summary{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.assertion-group-controls{display:flex;align-items:center;gap:10px;flex-shrink:0}.assertion-details-button{font:inherit;font-size:12px;font-weight:700;border:1px solid var(--accent);border-radius:6px;background:var(--accent-soft);color:var(--accent);padding:5px 10px;white-space:nowrap;cursor:pointer}.assertion-details-button:hover{filter:brightness(.94)}.assertion-details-button:focus-visible{outline:3px solid var(--accent-soft);outline-offset:2px}.assertion-group .assertion-list{margin-top:12px}.assertion-group .assertion-list[hidden]{display:none}
    .runtime-errors{display:grid;gap:8px;border-top:1px solid var(--line);padding-top:10px}.runtime-error,.failure-cause{display:grid;gap:6px;background:var(--fail-bg);border-radius:7px;padding:10px}.runtime-error-title{font-weight:750;color:var(--fail)}.failure-cause{background:var(--code-bg)}.failure-cause>div:nth-child(2){font-weight:650}.runtime-error details pre{max-height:360px;overflow:auto}
    @media(max-width:600px){.wrap{padding:20px 12px 40px}.verdict{grid-template-columns:1fr;justify-items:start}.grow{grid-template-columns:1fr 56px}.grow .bar{grid-column:1/-1;grid-row:2}.meta{gap:6px 14px}.assertion-group-heading{align-items:flex-start}.assertion-group-controls{flex-wrap:wrap;justify-content:flex-end}}
  </style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="eyebrow">QA Automation · Test Execution Report</div>
    <h1>${escapeHtml(suiteName)} — ผลรัน Automation</h1>
    <div class="meta">
      <span>รันเมื่อ <b>${escapeHtml(new Date(startedAt).toLocaleString('th-TH'))}</b></span>
      <span>Environment <b>${escapeHtml(environment.toUpperCase())}</b></span>
      <span>Tool <b>Playwright API</b></span>
      <span>Workers <b>${escapeHtml(process.env.PLAYWRIGHT_WORKERS || '1')}</b></span>
      <span>เวลารันรวม <b>${(runDuration / 1000).toFixed(1)} วินาที</b></span>
      <span>Repository <b class="mono">${escapeHtml(path.basename(process.cwd()))}</b></span>
    </div>
    <div class="header-actions">
      <button id="download-report" class="download-button" type="button" data-filename="${escapeHtml(downloadFileName)}">ดาวน์โหลดรายงาน HTML</button>
    </div>
  </header>
  <section aria-label="สรุปผล">
    <div class="verdict">
      <svg class="ring" viewBox="0 0 112 112" role="img" aria-label="ผ่าน ${passed} จาก ${runnable} ข้อ (${passRate.toFixed(1)}%)">
        <circle cx="56" cy="56" r="46" fill="none" stroke="var(--fail-bg)" stroke-width="12"/>
        <circle cx="56" cy="56" r="46" fill="none" stroke="var(--pass)" stroke-width="12" stroke-dasharray="${passDash.toFixed(1)} ${circumference}" transform="rotate(-90 56 56)"/>
        <text x="56" y="56" text-anchor="middle" font-size="21" font-weight="700">${passRate.toFixed(1)}%</text>
        <text x="56" y="75" text-anchor="middle" font-size="11" fill="var(--muted)">pass rate</text>
      </svg>
      <div>
        <div class="nums">
          <div class="num"><span class="v">${total}</span><span class="l">Test cases</span></div>
          <div class="num"><span class="v pass">${passed}</span><span class="l">Pass${flaky ? ` (Flaky ${flaky})` : ''}</span></div>
          <div class="num"><span class="v fail">${failed}</span><span class="l">Fail</span></div>
          <div class="num"><span class="v">${skipped}</span><span class="l">Skipped</span></div>
        </div>
        <p>${failed ? `มี ${failed} test case ที่ไม่ผ่าน ตรวจสาเหตุและ expected/actual ในส่วนด้านล่าง` : 'ทุก test case ที่รันผ่านตามผลที่คาดหวัง'} · บันทึก ${assertions.length} assertions</p>
      </div>
    </div>
  </section>
  <section aria-labelledby="groups-title">
    <h2 id="groups-title">ผลแยกตามกลุ่ม</h2>
    <div class="groups">${groupMarkup || '<p class="muted">ไม่มี test result</p>'}</div>
  </section>
  <section aria-labelledby="issues-title">
    <h2 id="issues-title">สาเหตุที่ไม่ผ่าน (${failed} ข้อ)</h2>
    <div class="issues">${issueMarkup}</div>
  </section>
  <section aria-labelledby="results-title">
    <div class="toolbar">
      <h2 id="results-title">ผลรายข้อ</h2>
      <div class="filters" role="group" aria-label="กรองผล">
        <button type="button" data-filter="all" aria-pressed="true">ทั้งหมด ${total}</button>
        <button type="button" data-filter="passed" aria-pressed="false">Pass ${passed}</button>
        <button type="button" data-filter="failed" aria-pressed="false">Fail ${failed}</button>
        <button type="button" data-filter="skipped" aria-pressed="false">Skipped ${skipped}</button>
      </div>
    </div>
    <div class="tablebox"><table>
      <thead><tr><th>TC</th><th>Scenario / รายละเอียด</th><th>Expected</th><th>Actual</th><th>Result</th><th>ms</th></tr></thead>
      <tbody>${tableRows || '<tr><td colspan="6">ไม่มี test result</td></tr>'}</tbody>
    </table></div>
    <p class="muted">เปิด “ดู steps / assertions” เพื่อดูรายละเอียดการทำงานและค่าที่ตรวจสอบ · ผล Fail แสดงสาเหตุจาก assertion หรือ Playwright error</p>
  </section>
  <footer>รายงานสร้างจาก Playwright test results และ assertion log ของรอบนี้ · ไฟล์นี้เป็น standalone HTML</footer>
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
      row.hidden = filter !== 'all' && row.dataset.status !== filter
        && !(filter === 'passed' && row.dataset.status === 'flaky');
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

  document.querySelectorAll('[data-assertion-target]').forEach((button) => {
    button.addEventListener('click', () => {
      const details = document.getElementById(button.getAttribute('aria-controls'));
      const expanded = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!expanded));
      button.textContent = expanded ? 'ดูรายละเอียด' : 'ซ่อนรายละเอียด';
      details.hidden = expanded;
    });
  });
</script>
</body>
</html>`;

  fs.writeFileSync(runReportPath, html);
  return runReportPath;
}

function writeRunAssertionReport(testResults = [], startedAt = Date.now()) {
  const reportableTests = testResults.map((item) => ({
    ...item,
    attempts: item.attempts || [item],
  }));
  return renderRunReport(reportableTests, startedAt);
}

function renderCheckTable(checks, groupIdPrefix = 'assertions') {
  const groups = new Map();
  checks.forEach((check, index) => {
    const assertion = check.assertion || 'Unnamed assertion';
    const step = assertion.match(/^(Step\s+\d+\s*:\s*[^:]+)(?::|$)/i)?.[1]?.trim();
    const operation = assertion.match(
      /^(get_store_products (?:before|after) check_stock)(?=\s|:)/i,
    )?.[1]?.toLowerCase();
    const endpoint = check.endpoint || { method: 'UNKNOWN', url: 'Unknown endpoint' };
    const key = `${step || operation || ''}\n${endpoint.method}\n${endpoint.url}`;
    const label = step || null;
    if (!groups.has(key)) groups.set(key, { label, checks: [] });
    groups.get(key).checks.push({ check, index });
  });

  const groupMarkup = [...groups.values()].map(({ label, checks: groupChecks }, groupIndex) => {
    const passed = groupChecks.filter(({ check }) => check.status === 'passed').length;
    const failed = groupChecks.length - passed;
    const status = failed ? 'fail' : 'pass';
    const relevantChecks = failed
      ? groupChecks.filter(({ check }) => check.status !== 'passed')
      : groupChecks;
    const checkNames = [...new Set(relevantChecks.map(({ check }) =>
      String(check.assertion || 'ไม่ระบุชื่อ check')
        .replace(/^(?:TC_[A-Z0-9.-]+|Step\s+\d+)\s*:\s*/i, '')
        .trim(),
    ))];
    const visibleCheckNames = checkNames.slice(0, 3);
    const remainingChecks = Math.max(0, relevantChecks.length - visibleCheckNames.length);
    const groupLabel = label || `${failed ? 'ไม่ผ่าน' : 'รายการตรวจ'}: ${
      visibleCheckNames.join('; ') || 'ไม่ระบุชื่อ check'
    }${remainingChecks ? ` (อีก ${remainingChecks} รายการ)` : ''}`;
    const groupId = `assertions-${String(groupIdPrefix).replace(/[^a-zA-Z0-9_-]/g, '-')}-${groupIndex}`;
    const cards = groupChecks.map(({ check, index }) => {
    const status = check.status === 'passed' ? 'passed' : 'failed';
    const endpoint = check.endpoint || { method: 'UNKNOWN', url: 'Unknown endpoint' };
    const error = check.error
      ? `<div class="failure-cause"><b>รายละเอียด assertion</b><pre>${escapeHtml(check.error)}</pre></div>`
      : '';
    const apiDetails = renderApiFailureDetails(check, index);
    return `<article class="assertion-card ${status}">
      <div class="assertion-head">
        <div>
          <div class="assertion-title">${index + 1}. ${escapeHtml(check.assertion || 'Unnamed assertion')}</div>
          <div class="assertion-meta"><span>Matcher: <code>${escapeHtml(check.matcher)}</code></span><span>Source: <code>${escapeHtml(check.source?.display || 'Unknown source')}</code></span></div>
        </div>
        <span class="pill ${status === 'passed' ? 'pass' : 'fail'}">${status === 'passed' ? 'ผ่านเงื่อนไข' : 'ไม่ผ่าน'}</span>
      </div>
      <div class="assertion-values">
        ${renderAssertionValue(
    'Expected',
    check.expected,
    `expected-${index}`,
    `<span class="expected-outcome ${status === 'passed' ? 'pass' : 'fail'}">${escapeHtml(assertionOutcome(check))}</span>`,
  )}
        ${renderAssertionValue('Actual', check.actual, `actual-${index}`)}
      </div>
      <div class="assertion-meta assertion-endpoint"><span>Endpoint: <code>${escapeHtml(endpoint.method)} ${escapeHtml(endpoint.url)}</code></span></div>
      ${apiDetails}
      ${error}
    </article>`;
    }).join('');
    const expanded = failed > 0;
    return `<div class="assertion-group">
      <div class="assertion-group-heading"><span class="assertion-group-summary">${escapeHtml(groupLabel)}<span class="pill ${status}">${failed ? `${failed} ไม่ผ่าน` : 'ผ่าน'}</span></span><span class="assertion-group-controls"><span>${passed} ผ่าน / ${failed} ไม่ผ่าน (${groupChecks.length} รายการ)</span><button type="button" class="assertion-details-button" data-assertion-target="${groupId}" aria-controls="${groupId}" aria-expanded="${expanded}">${expanded ? 'ซ่อนรายละเอียด' : 'ดูรายละเอียด'}</button></span></div>
      <div id="${groupId}" class="assertion-list"${expanded ? '' : ' hidden'}>${cards}</div>
    </div>`;
  }).join('');

  return `<div class="assertion-groups">${groupMarkup}</div>`;
}

module.exports = {
  expect,
  attachAssertionReport,
  clearRunAssertionReport,
  writeRunAssertionReport,
  setAssertionEndpoint,
  valueForReport,
};
