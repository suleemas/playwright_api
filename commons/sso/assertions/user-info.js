const { expect } = require('../../../report/expect-report');
// General response checks shared across SSO APIs.
const {
  expectObjectHasFields,
  expectResponse,
  expectErrorResponse,
  expectHttpStatus,
} = require('./shared-response-assertions');

// User-info API and scenario-specific checks.
function expectTokenResponse(
  tokenResponse,
  tokenBody,
  expectedStatus = 200,
  stepName = 'Step 1: Request access token',
) {
  expectHttpStatus(tokenResponse, expectedStatus, stepName);
  expect(tokenBody, `${stepName}: response body should exist`).toBeTruthy();
  expectObjectHasFields(tokenBody, [
    { key: 'access_token', type: 'string' },
    { key: 'refresh_token', type: 'string' },
    { key: 'token_type', type: 'string' },
    { key: 'expires_in', type: 'number' },
    { key: 'refresh_expires_in', type: 'number' },
    { key: 'id_token', type: 'string' },
    { key: 'not-before-policy', type: 'number' },
    { key: 'session_state', type: 'string' },
    { key: 'scope', type: 'string' },
  ], stepName);
  expect(
    tokenBody.token_type,
    `${stepName}: token_type should be Bearer`,
  ).toBe('Bearer');
  expect(
    tokenBody.expires_in,
    `${stepName}: expires_in should be greater than 0`,
  ).toBeGreaterThan(0);
}

function expectUserInfoResponse(
  userInfoResponse,
  userInfoBody,
  stepName = 'Step 2: Retrieve user info',
  expectedStatus = 200,
  expectedBodyStatus = 'success',
  expectedMessage = 'User information retrieved successfully.',
) {
  expectResponse(
    userInfoResponse,
    userInfoBody,
    expectedStatus,
    expectedBodyStatus,
    expectedMessage,
    expectedStatus,
    stepName,
  );
  expectObjectHasFields(userInfoBody, [
    { key: 'code', type: 'number' },
    { key: 'status', type: 'string' },
    { key: 'message', type: 'string' },
    { key: 'data', type: 'object' },
  ], stepName);
  expectObjectHasFields(userInfoBody.data, [
    { key: 'id', type: 'string' },
    { key: 'created_at', type: 'string' },
    { key: 'username', type: 'string' },
    { key: 'email', type: 'string' },
    { key: 'enabled', type: 'boolean' },
    { key: 'email_verified', type: 'boolean' },
    { key: 'first_name', type: 'string' },
    { key: 'last_name', type: 'string' },
    { key: 'attributes', type: 'object' },
  ], `${stepName}: data`);
  expectObjectHasFields(userInfoBody.data.attributes, [
    { key: 'partner_id', type: 'string' },
    { key: 'role', type: 'array' },
  ], `${stepName}: data.attributes`);
}

function expectUserInfoErrorResponse(
  userInfoResponse,
  userInfoBody,
  expectedMessage,
  expectedErrCode,
  stepName = 'Step 2: Retrieve user info',
  expectedStatus = 401,
  expectedBodyStatus = 'fail',
) {
  expectErrorResponse(
    userInfoResponse,
    userInfoBody,
    expectedStatus,
    expectedMessage,
    expectedErrCode,
    stepName,
    expectedBodyStatus,
  );
  expectObjectHasFields(userInfoBody, [
    { key: 'code', type: 'number' },
    { key: 'status', type: 'string' },
    { key: 'message', type: 'string' },
    { key: 'err_code', type: 'string' },
  ], stepName);
}

function expectUserInfoMatchesRegistration(
  userInfoResult,
  registrationData,
  stepName = 'Register verification',
  options = {},
) {
  expectHttpStatus(userInfoResult.response, 200, `${stepName}: user-info`);
  expect(userInfoResult.body?.code, `${stepName}: user-info code should be 200`).toBe(200);
  expect(userInfoResult.body?.status, `${stepName}: user-info status should be success`).toBe('success');
  expect(
    userInfoResult.body?.message,
    `${stepName}: user-info message should match`,
  ).toBe('User information retrieved successfully.');
  if (options.exactShape) {
    expectObjectHasFields(userInfoResult.body, [
      { key: 'code', type: 'number' },
      { key: 'status', type: 'string' },
      { key: 'message', type: 'string' },
      { key: 'data', type: 'object' },
    ], `${stepName}: user-info response`);
  }

  const userInfo = userInfoResult.body?.data;
  if (options.exactShape) {
    expectObjectHasFields(userInfo, [
      { key: 'id', type: 'string' },
      { key: 'created_at', type: 'string' },
      { key: 'username', type: 'string' },
      { key: 'enabled', type: 'boolean' },
      { key: 'email_verified', type: 'boolean' },
      { key: 'first_name', type: 'string' },
      { key: 'last_name', type: 'string' },
      { key: 'email', type: 'string' },
      { key: 'attributes', type: options.requiredFieldsOnly ? 'null' : 'object' },
    ], `${stepName}: user-info data`);
    if (!options.requiredFieldsOnly) {
      expectObjectHasFields(userInfo.attributes, [
        { key: 'partner_id', type: 'string' },
        { key: 'phone', type: 'string' },
        { key: 'role', type: 'array' },
      ], `${stepName}: user-info attributes`);
    }
  }

  const attributes = registrationData?.attributes || {};
  expect(
    userInfo?.username,
    `${stepName}: username should match`,
  ).toBe(registrationData.username.toLowerCase());
  if (attributes.email !== undefined) {
    expect(userInfo?.email, `${stepName}: email should match`).toBe(attributes.email);
  }
  if (attributes.first_name !== undefined) {
    expect(
      userInfo?.first_name,
      `${stepName}: first_name should match`,
    ).toBe(attributes.first_name);
  }
  if (attributes.last_name !== undefined) {
    expect(
      userInfo?.last_name,
      `${stepName}: last_name should match`,
    ).toBe(attributes.last_name);
  }
  if (attributes.phone !== undefined) {
    expect(
      userInfo?.attributes?.phone,
      `${stepName}: phone should match`,
    ).toBe(attributes.phone);
  }
  if (attributes.partner_id !== undefined) {
    expect(
      userInfo?.attributes?.partner_id,
      `${stepName}: partner_id should match`,
    ).toBe(attributes.partner_id);
  }
  if (attributes.role !== undefined) {
    expect(
      userInfo?.attributes?.role,
      `${stepName}: role should match`,
    ).toEqual([...new Set(attributes.role)]);
  }
  if (options.requiredFieldsOnly) {
    expect(userInfo?.first_name, `${stepName}: first_name should be empty`).toBe('');
    expect(userInfo?.last_name, `${stepName}: last_name should be empty`).toBe('');
    expect(userInfo?.email, `${stepName}: email should be empty`).toBe('');
    expect(userInfo?.attributes, `${stepName}: attributes should be null`).toBeNull();
  }
}

function expectClientCredentialsUserInfo(
  userInfoResult,
  clientId,
  stepName = 'Client credentials user-info',
) {
  expectResponse(
    userInfoResult.response,
    userInfoResult.body,
    200,
    'success',
    'User information retrieved successfully.',
    200,
    stepName,
  );
  expectObjectHasFields(userInfoResult.body, [
    { key: 'code', type: 'number' },
    { key: 'status', type: 'string' },
    { key: 'message', type: 'string' },
    { key: 'data', type: 'object' },
  ], stepName);
  expect(userInfoResult.body.data.username, `${stepName}: service account username`)
    .toBe(`service-account-${clientId}`);
  expect(userInfoResult.body.data.enabled, `${stepName}: account should be enabled`)
    .toBe(true);
  expect(userInfoResult.body.data.email_verified, `${stepName}: email should be unverified`)
    .toBe(false);
}

module.exports = {
  expectTokenResponse,
  expectUserInfoResponse,
  expectUserInfoErrorResponse,
  expectUserInfoMatchesRegistration,
  expectClientCredentialsUserInfo,
};
