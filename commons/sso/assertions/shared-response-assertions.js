const { test } = require('@playwright/test');
const {
  expect,
  setAssertionEndpoint,
  valueForReport,
} = require('../../../report/expect-report');

// General response checks: capture the API response for reports.
function attachApiResponse(response, body, stepName) {
  if (!response || typeof response.status !== 'function') {
    return;
  }
  setAssertionEndpoint(response);

  const responseLog = {
    step: stepName,
    endpoint: typeof response.url === 'function' ? response.url() : null,
    method:
      typeof response.request === 'function'
        ? response.request().method()
        : null,
    httpStatus: response.status(),
    responseBody: valueForReport(body),
  };
  const responseLogText = JSON.stringify(responseLog, null, 2);

  try {
    test.info().attach(`API Response - ${stepName}`, {
      body: Buffer.from(responseLogText),
      contentType: 'application/json',
    });
  } catch {
    // Attachments are only available while a Playwright test is running.
  }
}

// General response checks: validate common object, envelope, and status shapes.
function expectObjectHasFields(object, requiredFields, stepName = 'Response validation') {
  expect(object, `${stepName}: object should be present`).toBeTruthy();

  const expectedKeys = requiredFields.map(({ key }) => key);
  const actualKeys = Object.keys(object);
  const missingKeys = expectedKeys.filter(
    (key) => !actualKeys.includes(key),
  );
  const unexpectedKeys = actualKeys.filter(
    (key) => !expectedKeys.includes(key),
  );

  expect(
    missingKeys,
    `${stepName}: missing field(s): ${missingKeys.join(', ')}`,
  ).toEqual([]);
  expect(
    unexpectedKeys,
    `${stepName}: unexpected field(s): ${unexpectedKeys.join(', ')}`,
  ).toEqual([]);

  requiredFields.forEach(({ key, type }) => {
    const value = object[key];
    if (type === 'null') {
      expect(value, `${stepName}: ${key} should be null`).toBeNull();
    } else if (type === 'array') {
      expect(Array.isArray(value), `${stepName}: ${key} should be an array`).toBe(true);
    } else if (type === 'arrayOrNull') {
      expect(
        value === null || Array.isArray(value),
        `${stepName}: ${key} should be an array or null`,
      ).toBe(true);
    } else if (type === 'object') {
      expect(
        value !== null && typeof value === 'object',
        `${stepName}: ${key} should be an object`,
      ).toBe(true);
    } else if (['string', 'number', 'boolean'].includes(type)) {
      expect(
        typeof value,
        `${stepName}: ${key} should be a ${type}`,
      ).toBe(type);
    } else {
      throw new Error(
        `${stepName}: unsupported type "${type}" for field "${key}"`,
      );
    }
  });
}

function expectResponse(
  response,
  body,
  expectedHttpStatus,
  expectedBodyStatus,
  expectedMessage,
  expectedBodyCode = expectedHttpStatus,
  stepName = 'Response',
) {
  attachApiResponse(response, body, stepName);
  const actualHttpStatus = response.status();
  expect(
    actualHttpStatus,
    `${stepName}: HTTP status should match`,
  ).toBe(expectedHttpStatus);
  expect(
    body,
    `${stepName}: response body should exist`,
  ).toBeTruthy();
  expect(
    typeof body.code,
    `${stepName}: code should be a number`,
  ).toBe('number');
  expect(
    typeof body.status,
    `${stepName}: status should be a string`,
  ).toBe('string');
  expect(
    typeof body.message,
    `${stepName}: message should be a string`,
  ).toBe('string');
  expect(
    body.code,
    `${stepName}: code should match`,
  ).toBe(expectedBodyCode);
  expect(
    body.status,
    `${stepName}: body status should match`,
  ).toBe(expectedBodyStatus);
  expect(
    body.message,
    `${stepName}: message should match`,
  ).toBe(expectedMessage);
}

function expectErrorResponse(
  response,
  body,
  expectedHttpStatus,
  expectedMessage,
  expectedErrCode,
  stepName = 'Error response',
  expectedBodyStatus = 'fail',
) {
  expectResponse(
    response,
    body,
    expectedHttpStatus,
    expectedBodyStatus,
    expectedMessage,
    expectedHttpStatus,
    stepName,
  );
  expect(
    typeof body.err_code,
    `${stepName}: err_code should be a string`,
  ).toBe('string');
  expect(
    body.err_code,
    `${stepName}: err_code should match`,
  ).toBe(expectedErrCode);
}

function expectHttpStatus(response, expectedHttpStatus, stepName = 'Response') {
  setAssertionEndpoint(response);
  expect(response.status(), `${stepName}: HTTP status`).toBe(expectedHttpStatus);
}

module.exports = {
  expectObjectHasFields,
  expectResponse,
  expectErrorResponse,
  expectHttpStatus,
};
