const { expect } = require('../../../report/expect-report');
// General response checks shared across SSO APIs.
const {
  expectObjectHasFields,
  expectResponse,
  expectErrorResponse,
  expectHttpStatus,
} = require('./shared-response-assertions');

// Create-client API and scenario-specific checks.
function expectCreateClientSuccess(
  response,
  body,
  payload,
  stepName = 'Create client',
  expectedStatus = 201,
  expectedBodyStatus = 'success',
  expectedMessage = 'Client created successfully.',
) {
  expectResponse(
    response,
    body,
    expectedStatus,
    expectedBodyStatus,
    expectedMessage,
    expectedStatus,
    stepName,
  );
  expectObjectHasFields(body, [
    { key: 'code', type: 'number' },
    { key: 'status', type: 'string' },
    { key: 'message', type: 'string' },
    { key: 'data', type: 'object' },
  ], stepName);

  const data = body?.data;
  expect(data, `${stepName}: data should exist`).toBeTruthy();
  payload = payload || {};
  const isPublicClient = payload.public_client ?? false;
  Object.keys(payload).forEach((key) => {
    if (key !== 'attributes') {
      expect(
        data[key],
        `${stepName}: ${key} should match request payload`,
      ).toEqual(payload[key]);
    }
  });
  expect(
    data.name,
    `${stepName}: name should match or default to client_id`,
  ).toBe(payload.name ?? payload.client_id);
  expect(
    data.description ?? '',
    `${stepName}: description should match or default to empty`,
  ).toBe(payload.description ?? '');
  expect(
    data.public_client,
    `${stepName}: public_client should default correctly`,
  ).toBe(isPublicClient);
  expect(
    data.service_accounts_enabled,
    `${stepName}: service_accounts_enabled should default correctly`,
  ).toBe(payload.service_accounts_enabled ?? false);
  expect(
    data.direct_access_grants_enabled,
    `${stepName}: direct_access_grants_enabled should default correctly`,
  ).toBe(payload.direct_access_grants_enabled ?? false);

  if (!isPublicClient) {
    expect(
      typeof data.client_secret,
      `${stepName}: client_secret should be a string`,
    ).toBe('string');
    expect(
      data.client_secret.length,
      `${stepName}: client_secret should not be empty`,
    ).toBeGreaterThan(0);
    expect(
      Object.keys(data).sort(),
      `${stepName}: confidential client fields should match exactly`,
    ).toEqual(
      [
        'id',
        'client_id',
        'name',
        'public_client',
        'description',
        'service_accounts_enabled',
        'direct_access_grants_enabled',
        'client_secret',
      ].sort(),
    );
  } else {
    expect(data, `${stepName}: client_secret should not exist`).not.toHaveProperty('client_secret');
    expect(
      Object.keys(data).sort(),
      `${stepName}: public client fields should match exactly`,
    ).toEqual(
      [
        'id',
        'client_id',
        'name',
        'public_client',
        'description',
        'service_accounts_enabled',
        'direct_access_grants_enabled',
      ].sort(),
    );
  }
  expect(
    typeof data.id,
    `${stepName}: id should be a string`,
  ).toBe('string');
  expect(data.id.length, `${stepName}: id should not be empty`).toBeGreaterThan(0);
  expect(
    typeof data.client_id,
    `${stepName}: client_id should be a string`,
  ).toBe('string');
  expect(
    data.client_id.length,
    `${stepName}: client_id should not be empty`,
  ).toBeGreaterThan(0);
}

function expectCreateClientError(
  response,
  body,
  status,
  message,
  errCode,
  stepName = 'Create client',
  expectedBodyStatus = 'fail',
) {
  expectErrorResponse(
    response,
    body,
    status,
    message,
    errCode,
    stepName,
    expectedBodyStatus,
  );
}

function expectCreateClientValidationError(response, body, stepName = 'Create client') {
  expectCreateClientError(
    response,
    body,
    400,
    'Request validation failed',
    'validation_failed',
    stepName,
  );
  expect(Object.keys(body).sort(), `${stepName}: error fields should match exactly`)
    .toEqual(['code', 'err_code', 'message', 'status']);
}

module.exports = {
  expectCreateClientSuccess,
  expectCreateClientError,
  expectCreateClientValidationError,
};
