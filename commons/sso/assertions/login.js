const { expect } = require('../../../report/expect-report');
// General response checks shared across SSO APIs.
const {
  expectObjectHasFields,
  expectResponse,
  expectErrorResponse,
  expectHttpStatus,
} = require('./shared-response-assertions');

// Login API and scenario-specific checks.
function decodeJwtPayload(token, stepName) {
  const segments = token.split('.');
  expect(segments, `${stepName}: access_token should be a 3-part JWT`).toHaveLength(3);

  let claims;
  try {
    claims = JSON.parse(Buffer.from(segments[1], 'base64url').toString('utf8'));
  } catch (error) {
    throw new Error(`${stepName}: access_token payload is not valid base64url JSON`, {
      cause: error,
    });
  }
  if (!claims || typeof claims !== 'object' || Array.isArray(claims)) {
    throw new Error(`${stepName}: access_token payload should be a JSON object`);
  }
  return claims;
}

function expectLoginAccessToken(
  loginResult,
  stepName = 'Login',
  expectedStatus = 200,
  expectedBodyStatus = 'success',
  expectedMessage = 'Login successfully.',
) {
  expectResponse(
    loginResult.response,
    loginResult.body,
    expectedStatus,
    expectedBodyStatus,
    expectedMessage,
    expectedStatus,
    stepName,
  );
  expectObjectHasFields(loginResult.body, [
    { key: 'code', type: 'number' },
    { key: 'status', type: 'string' },
    { key: 'message', type: 'string' },
    { key: 'data', type: 'object' },
  ], stepName);

  const accessToken = loginResult.body?.data?.access_token;
  expect(typeof accessToken, `${stepName}: access_token should be a string`).toBe('string');
  expect(accessToken.length, `${stepName}: access_token should not be empty`).toBeGreaterThan(0);
}

function expectLoginSuccess(
  loginResult,
  grantType = 'password',
  stepName = 'Login',
  expectedStatus = 200,
  expectedBodyStatus = 'success',
  expectedMessage = 'Login successfully.',
) {
  expectResponse(
    loginResult.response,
    loginResult.body,
    expectedStatus,
    expectedBodyStatus,
    expectedMessage,
    expectedStatus,
    stepName,
  );
  expectObjectHasFields(loginResult.body, [
    { key: 'code', type: 'number' },
    { key: 'status', type: 'string' },
    { key: 'message', type: 'string' },
    { key: 'data', type: 'object' },
  ], stepName);

  const data = loginResult.body.data;
  expectObjectHasFields(data, [
    { key: 'access_token', type: 'string' },
    { key: 'expires_in', type: 'number' },
    { key: 'refresh_expires_in', type: 'number' },
    { key: 'refresh_token', type: 'string' },
    { key: 'token_type', type: 'string' },
    { key: 'id_token', type: 'string' },
    { key: 'not-before-policy', type: 'number' },
    { key: 'session_state', type: 'string' },
    { key: 'scope', type: 'string' },
  ], `${stepName}: data`);
  const accessTokenClaims = decodeJwtPayload(data.access_token, stepName);
  expect(
    typeof accessTokenClaims.iat,
    `${stepName}: access_token iat claim should be a number`,
  ).toBe('number');
  expect(
    typeof accessTokenClaims.exp,
    `${stepName}: access_token exp claim should be a number`,
  ).toBe('number');
  expect(
    accessTokenClaims.exp - accessTokenClaims.iat,
    `${stepName}: access_token lifetime (exp - iat) should be 3600 seconds`,
  ).toBe(3600);
  expect(
    data.access_token.length,
    `${stepName}: access_token should not be empty`,
  ).toBeGreaterThan(0);
  expect(
    data.id_token.length,
    `${stepName}: id_token should not be empty`,
  ).toBeGreaterThan(0);
  expect(
    data.token_type,
    `${stepName}: token_type should be Bearer`,
  ).toBe('Bearer');
  expect(data.expires_in, `${stepName}: expires_in should be at least 3599`).toBeGreaterThanOrEqual(3599);
  expect(data.expires_in, `${stepName}: expires_in should be at most 3600`).toBeLessThanOrEqual(3600);
  expect(data.scope, `${stepName}: scope should match`).toBe('openid profile email');
  if (grantType === 'client_credentials') {
    expect(
      data.refresh_expires_in,
      `${stepName}: refresh_expires_in should be 0`,
    ).toBe(0);
    expect(
      data.refresh_token,
      `${stepName}: refresh_token should be empty`,
    ).toBe('');
  } else {
    expect(
      data.refresh_expires_in,
      `${stepName}: refresh_expires_in should be at least 7199`,
    ).toBeGreaterThanOrEqual(7199);
    expect(
      data.refresh_expires_in,
      `${stepName}: refresh_expires_in should be at most 7200`,
    ).toBeLessThanOrEqual(7200);
    expect(
      data.refresh_token.length,
      `${stepName}: refresh_token should not be empty`,
    ).toBeGreaterThan(0);
  }
}

function expectLoginFailure(
  loginResult,
  stepName = 'Login',
  expectedStatus = 401,
  expectedBodyStatus = 'fail',
  expectedMessage = 'Login failed.',
  expectedErrCode = 'login_failed',
) {
  expectErrorResponse(
    loginResult.response,
    loginResult.body,
    expectedStatus,
    expectedMessage,
    expectedErrCode,
    stepName,
    expectedBodyStatus,
  );
  expect(
    loginResult.body,
    `${stepName}: should not expose data/token`,
  ).not.toHaveProperty('data');
  expect(
    JSON.stringify(loginResult.body),
    `${stepName}: should not expose access_token`,
  ).not.toContain('access_token');
}

function expectLoginValidationFailure(
  loginResult,
  stepName = 'Login',
  expectedStatus = 400,
  expectedBodyStatus = 'fail',
  expectedMessage = 'Request validation failed',
  expectedErrCode = 'validation_failed',
) {
  expectErrorResponse(
    loginResult.response,
    loginResult.body,
    expectedStatus,
    expectedMessage,
    expectedErrCode,
    stepName,
    expectedBodyStatus,
  );
  expect(
    loginResult.body,
    `${stepName}: should not expose data`,
  ).not.toHaveProperty('data');
}

function expectLoginRouteFailure(
  loginResult,
  stepName = 'Login',
  expectedStatus = 404,
  expectedBodyStatus = 'fail',
  expectedMessage = 'no Route matched with those values',
) {
  expectHttpStatus(loginResult.response, expectedStatus, stepName);
  expectObjectHasFields(loginResult.body, [
    { key: 'message', type: 'string' },
    { key: 'request_id', type: 'string' },
  ], stepName);
  expect(
    loginResult.body.message,
    `${stepName}: message should match`,
  ).toBe(expectedMessage);
  expect(
    loginResult.body.request_id.length,
    `${stepName}: request_id should not be empty`,
  ).toBeGreaterThan(0);
  expect(
    loginResult.body,
    `${stepName}: should not expose data`,
  ).not.toHaveProperty('data');
  expect(
    JSON.stringify(loginResult.body),
    `${stepName}: should not expose access_token`,
  ).not.toContain('access_token');
}

module.exports = {
  expectLoginAccessToken,
  expectLoginSuccess,
  expectLoginFailure,
  expectLoginValidationFailure,
  expectLoginRouteFailure,
};
