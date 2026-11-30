const { test } = require('@playwright/test');

// Shared by every promotion/*/api-client.js (same mechanism as
// commons/cominv/result-logger.js and commons/uso/result-logger.js): after
// each API call, stashes the request input, HTTP status and response body
// as a test attachment named "qa-io" so csv-reporter.js can pull it back
// out in onTestEnd() and write one CSV row per test case.
function attachResult({ input, response, responseBody }) {
  try {
    const payload = {
      httpStatus: response.status(),
      input,
      output: responseBody,
    };
    test.info().attach('qa-io', {
      body: Buffer.from(JSON.stringify(payload)),
      contentType: 'application/json',
    });
  } catch (err) {
    // Never let logging break the actual test run.
  }
}

module.exports = { attachResult };
