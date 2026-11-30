const { expect, setAssertionEndpoint } = require('../../../report/expect-report');
// General response checks shared across SSO APIs.
const {
  expectObjectHasFields,
  expectErrorResponse,
  expectHttpStatus,
} = require('./shared-response-assertions');

// Get-client API and scenario-specific checks.
function expectGetClientSuccess(getResult, payload, stepName = 'Get client') {
  setAssertionEndpoint(getResult.response, undefined, {
    responseBody: getResult.body,
  });
  const data = getResult.body.data;
  const isPublicClient = payload.public_client ?? false;
  const expectedFields = [
    { key: 'id', type: 'string' },
    { key: 'client_id', type: 'string' },
    { key: 'name', type: 'string' },
    { key: 'public_client', type: 'boolean' },
    { key: 'description', type: 'string' },
    { key: 'service_accounts_enabled', type: 'boolean' },
    { key: 'direct_access_grants_enabled', type: 'boolean' },
  ];
  if (!isPublicClient) expectedFields.push({ key: 'client_secret', type: 'string' });
  expectObjectHasFields(data, expectedFields, `${stepName}: data`);

  const expectedValues = {
    client_id: payload.client_id,
    name: payload.name ?? payload.client_id,
    public_client: isPublicClient,
    description: payload.description ?? '',
    service_accounts_enabled: payload.service_accounts_enabled ?? false,
    direct_access_grants_enabled: payload.direct_access_grants_enabled ?? false,
  };
  for (const [key, value] of Object.entries(expectedValues)) {
    expect(data[key], `${stepName}: ${key} should match create payload`).toEqual(value);
  }
  expect(data.id.length, `${stepName}: id should not be empty`).toBeGreaterThan(0);
  if (isPublicClient) {
    expect(data, `${stepName}: public client should not expose client_secret`)
      .not.toHaveProperty('client_secret');
  } else {
    expect(data.client_secret.length, `${stepName}: client_secret should not be empty`)
      .toBeGreaterThan(0);
  }
}

function expectGetClientViaKongSuccess(getResult, payload, stepName = 'Get client via Kong') {
  setAssertionEndpoint(getResult.response, undefined, {
    responseBody: getResult.body,
  });
  const data = getResult.body?.data;
  expectObjectHasFields(data, [
    { key: 'id', type: 'string' },
    { key: 'client_id', type: 'string' },
    { key: 'name', type: 'string' },
    { key: 'public_client', type: 'boolean' },
    { key: 'description', type: 'string' },
    { key: 'service_accounts_enabled', type: 'boolean' },
    { key: 'direct_access_grants_enabled', type: 'boolean' },
  ], `${stepName}: data`);
  expect(data.client_id, `${stepName}: client_id should match`).toBe(payload.client_id);
  expect(data.name, `${stepName}: name should match`).toBe(payload.name);
  expect(data.public_client, `${stepName}: public_client should match`)
    .toBe(payload.public_client);
  expect(data.description ?? '', `${stepName}: description should match`)
    .toBe(payload.description ?? '');
  expect(data.service_accounts_enabled, `${stepName}: service_accounts_enabled should match`)
    .toBe(payload.service_accounts_enabled);
  expect(data.direct_access_grants_enabled, `${stepName}: direct_access_grants_enabled should match`)
    .toBe(payload.direct_access_grants_enabled);
  expect(data, `${stepName}: public client should not expose client_secret`)
    .not.toHaveProperty('client_secret');
  expect(Object.keys(data).sort(), `${stepName}: data fields should match exactly`)
    .toEqual([
      'id',
      'client_id',
      'name',
      'public_client',
      'description',
      'service_accounts_enabled',
      'direct_access_grants_enabled',
    ].sort());
  expect(data.id, `${stepName}: id should be a non-empty string`).toBeTruthy();
  expect(data.client_id, `${stepName}: client_id should be a non-empty string`).toBeTruthy();
}

function expectGetClientRouteFailure(getResult, stepName = 'Get client route failure') {
  expectHttpStatus(getResult.response, 404, stepName);
  expect(getResult.body, `${stepName}: response body should exist`).toBeTruthy();
  expect(getResult.body.message, `${stepName}: route error message`)
    .toBe('no Route matched with those values');
  expect(
    typeof getResult.body.request_id,
    `${stepName}: request_id should be a string`,
  ).toBe('string');
  expect(getResult.body.request_id, `${stepName}: request_id should not be empty`)
    .toBeTruthy();
}

function expectGetClientNotFound(getResult, stepName = 'Get client not found') {
  expectErrorResponse(
    getResult.response,
    getResult.body,
    404,
    'Client not found.',
    'client_not_found',
    stepName,
  );
  expectObjectHasFields(getResult.body, [
    { key: 'code', type: 'number' },
    { key: 'status', type: 'string' },
    { key: 'message', type: 'string' },
    { key: 'err_code', type: 'string' },
  ], stepName);
}

function expectGetClientUnauthorized(getResult, stepName = 'Get client unauthorized') {
  expectHttpStatus(getResult.response, 403, stepName);
  expectObjectHasFields(getResult.body, [
    { key: 'message', type: 'string' },
  ], stepName);
  expect(getResult.body.message, `${stepName}: gateway message`).toBe('Unauthorized');
}

module.exports = {
  expectGetClientSuccess,
  expectGetClientViaKongSuccess,
  expectGetClientRouteFailure,
  expectGetClientNotFound,
  expectGetClientUnauthorized,
};
