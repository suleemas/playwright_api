const { expect } = require('../../../report/expect-report');
// General response checks shared across SSO APIs.
const {
  expectObjectHasFields,
  expectResponse,
  expectErrorResponse,
  expectHttpStatus,
} = require('./shared-response-assertions');

// Logout API and scenario-specific checks.
function expectLogoutSuccess(
  logoutResult,
  stepName = 'Logout',
  expectedStatus = 200,
  expectedBodyStatus = 'success',
  expectedMessage = 'Logout successfully.',
) {
  expectResponse(
    logoutResult.response,
    logoutResult.body,
    expectedStatus,
    expectedBodyStatus,
    expectedMessage,
    expectedStatus,
    stepName,
  );
  expectObjectHasFields(logoutResult.body, [
    { key: 'code', type: 'number' },
    { key: 'status', type: 'string' },
    { key: 'message', type: 'string' },
    { key: 'data', type: 'null' },
  ], stepName);
  expect(
    logoutResult.body,
    `${stepName}: should not expose err_code`,
  ).not.toHaveProperty('err_code');

  const text = JSON.stringify(logoutResult.body);
  expect(
    text,
    `${stepName}: should not expose access_token`,
  ).not.toContain('access_token');
  expect(
    text,
    `${stepName}: should not expose refresh_token`,
  ).not.toContain('refresh_token');
}

function expectLogoutFailure(
  logoutResult,
  stepName = 'Logout',
  expectedStatus = 500,
  expectedBodyStatus = 'fail',
  expectedMessage = 'Logout failed.',
  expectedErrCode = 'logout_failed',
) {
  expectErrorResponse(
    logoutResult.response,
    logoutResult.body,
    expectedStatus,
    expectedMessage,
    expectedErrCode,
    stepName,
    expectedBodyStatus,
  );
  expectObjectHasFields(logoutResult.body, [
    { key: 'code', type: 'number' },
    { key: 'status', type: 'string' },
    { key: 'message', type: 'string' },
    { key: 'err_code', type: 'string' },
  ], stepName);
  expect(
    logoutResult.body,
    `${stepName}: should not expose data`,
  ).not.toHaveProperty('data');
}

function expectLogoutRouteFailure(
  logoutResult,
  stepName = 'Logout',
  expectedStatus = 404,
  expectedMessage = 'no Route matched with those values',
) {
  expectHttpStatus(logoutResult.response, expectedStatus, stepName);
  expectObjectHasFields(logoutResult.body, [
    { key: 'message', type: 'string' },
    { key: 'request_id', type: 'string' },
  ], stepName);
  expect(
    logoutResult.body.message,
    `${stepName}: message should match`,
  ).toBe(expectedMessage);
  expect(
    logoutResult.body.request_id.length,
    `${stepName}: request_id should not be empty`,
  ).toBeGreaterThan(0);
  expect(
    logoutResult.body,
    `${stepName}: should not expose data`,
  ).not.toHaveProperty('data');
}

module.exports = {
  expectLogoutSuccess,
  expectLogoutFailure,
  expectLogoutRouteFailure,
};
