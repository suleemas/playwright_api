const crypto = require('crypto');
const { test } = require('@playwright/test');
const { expect, setAssertionEndpoint } = require('../../report/expect-report');
const authorizationApi = require('../../commons/sso/api-client/authorization-service-api');
const getClientApi = require('../../commons/sso/api-client/get-client');
const loginApi = require('../../commons/sso/api-client/login');
const getClientAssertions = require('../../commons/sso/assertions/get-client');
const loginAssertions = require('../../commons/sso/assertions/login');
const { createClientAndRegisterUser } = require('../../commons/sso/sso-test-helpers');

const { SSO_KONG_ENDPOINTS } = require('../../endpoints/sso/sso-service-endpoints');
const {
  createClientId,
  createLoginRegistrationData,
} = require('../../dataset/sso/sso-test-data');

const realm = process.env.PARTNERS_REALM || 'partners';
let prepared;

function expectRequestSucceeded(result, stepName) {
  setAssertionEndpoint(result.response, undefined, {
    responseBody: result.body,
  });

  const responseSummary = `HTTP ${result.response.status()} ${JSON.stringify(result.body)}`;
  expect(
    result.response.ok(),
    `${stepName}: expected 2xx, got ${responseSummary}`,
  ).toBe(true);
}

async function prepareClientLookup(request, testId) {
  authorizationApi.validateConfiguration();

  const setupState = {
    requestId: crypto.randomUUID(),
    clientId: createClientId('client'),
    registrationData: createLoginRegistrationData(),
  };

  prepared = setupState;

  const setup = await createClientAndRegisterUser(request, {
    clientId: setupState.clientId,
    registrationData: setupState.registrationData,
    stepName: 'Setup',
  });
  setupState.clientPayload = setup.createdClient.payload;

  const clientRecord = await authorizationApi.createClientRecord(
    request, setupState.clientId, setupState.requestId,
  );
  expectRequestSucceeded(clientRecord, 'Setup: add authorization client');

  const endpointRole =
    testId === 'TC_10'
      ? 'Admin'
      : setupState.registrationData.attributes.role[0];
  const endpointPartnerId =
    testId === 'TC_11'
      ? 'partner888'
      : setupState.registrationData.attributes.partner_id;
  const endpointToCreate = {
    method: 'GET',
    path: `/authentication/internal/v1/clients/${realm}/{id}`,
    domain: SSO_KONG_ENDPOINTS.clientDomain,
    sales_channel: 'amaze',
    attributes: {
      role: [endpointRole],
      partner_id: endpointPartnerId,
    },
    permission_required: true,
    status: 'active',
  };
  const {
    listResult: endpointList,
    items,
    endpoint: foundEndpoint,
  } = await authorizationApi.createEndpointAndFind(
    request,
    endpointToCreate,
    setupState.requestId,
  );
  expectRequestSucceeded(endpointList, 'Setup: list authorization endpoints');
  if (!Array.isArray(items)) {
    throw new Error(
      'Setup: list authorization endpoints response data.items should be an array',
    );
  }

  if (!foundEndpoint) {
    const samePath = items.filter((item) => item.path === endpointToCreate.path);
    const reason =
      samePath.length === 0
        ? `No authorization endpoint found for path ${endpointToCreate.path}`
        : 'Authorization endpoint path found, but partner_id/role did not match: '
          + JSON.stringify(samePath.map((item) => item.attributes));

    expect(foundEndpoint, `Setup: ${reason}`).toBeTruthy();
  }

  const endpointId = foundEndpoint?.id;
  expect(
    typeof endpointId,
    'Setup: authorization endpoint should have a string id',
  ).toBe('string');
  expect(
    endpointId,
    'Setup: authorization endpoint id should not be empty',
  ).toBeTruthy();
  setupState.endpointId = endpointId;

  const realmGrant = await authorizationApi.grantRealm(
    request,
    endpointId,
    setupState.requestId,
  );
  expectRequestSucceeded(realmGrant, 'Setup: grant realm access');

  const clientGrant = await authorizationApi.grantClient(
    request,
    setupState.clientId,
    endpointId,
    setupState.requestId,
  );
  expectRequestSucceeded(clientGrant, 'Setup: grant client access');

  const sync = await authorizationApi.syncOpa(request, setupState.requestId);
  expectRequestSucceeded(sync, 'Setup: sync authorization policy');

  // These cases intentionally exercise requests without a valid access token.
  if (['TC_07', 'TC_08'].includes(testId)) {
    return setupState;
  }

  const login = await loginApi.login(request, {
    grant_type: 'password',
    username: setupState.registrationData.username,
    password: setupState.registrationData.password,
    client_id: setupState.clientId,
  });
  loginAssertions.expectLoginSuccess(login, 'password', 'Setup: login');
  setupState.accessToken = login.body.data.access_token;

  return setupState;
}

async function removeAuthorizationEndpoint(request, preparedState) {
  if (!preparedState?.endpointId) {
    return;
  }

  const deletion = await authorizationApi.deleteEndpoint(
    request,
    preparedState.endpointId,
    preparedState.requestId,
  );
  const sync = await authorizationApi.syncOpa(request, preparedState.requestId);
  expectRequestSucceeded(deletion, 'Teardown: delete authorization endpoint');
  expectRequestSucceeded(sync, 'Teardown: sync authorization policy');
}

test.describe('SSO Get Client API via Kong', () => {
  test.beforeEach(async ({ request }, testInfo) => {
    const testId = testInfo.title.match(/^TC_\d+/)?.[0];
    prepared = undefined;

    if (!testId) {
      throw new Error(`Unknown Get Client test case: ${testInfo.title}`);
    }

    await prepareClientLookup(request, testId);
  });

  test.afterEach(async ({ request }) => {
    try {
      await removeAuthorizationEndpoint(request, prepared);
    } finally {
      prepared = undefined;
    }
  });

  test('TC_01: missing client_id returns Kong route error', async ({ request }) => {
    const result = await getClientApi.getClientViaKong(request, {
      realm,
      trailingSlash: true,
      accessToken: prepared.accessToken,
    });
    getClientAssertions.expectGetClientRouteFailure(result, 'TC_01');
  });

  test('TC_02: missing realm returns Kong route error', async ({ request }) => {
    const result = await getClientApi.getClientViaKong(request, {
      clientId: prepared.clientId,
      accessToken: prepared.accessToken,
    });
    getClientAssertions.expectGetClientRouteFailure(result, 'TC_02');
  });

  test('TC_03: missing realm and client_id returns Kong route error', async ({ request }) => {
    const result = await getClientApi.getClientViaKong(request, {
      accessToken: prepared.accessToken,
    });
    getClientAssertions.expectGetClientRouteFailure(result, 'TC_03');
  });

  test('TC_04: valid parameters retrieve public client metadata', async ({ request }) => {
    const result = await getClientApi.getClientViaKong(request, {
      realm,
      clientId: prepared.clientId,
      accessToken: prepared.accessToken,
    });
    getClientAssertions.expectGetClientViaKongSuccess(
      result,
      prepared.clientPayload,
      'TC_04',
    );
  });

  test('TC_05: invalid realm returns Kong route error', async ({ request }) => {
    const result = await getClientApi.getClientViaKong(request, {
      realm: 'Invaild_realm',
      clientId: prepared.clientId,
      accessToken: prepared.accessToken,
    });
    getClientAssertions.expectGetClientRouteFailure(result, 'TC_05');
  });

  test('TC_06: unknown client_id returns client-not-found error', async ({ request }) => {
    const result = await getClientApi.getClient(
      request,
      'Invaild_client',
      realm,
      prepared.accessToken,
    );
    getClientAssertions.expectGetClientNotFound(result, 'TC_06');
  });

  test('TC_07: request without an access token is rejected', async ({ request }) => {
    const result = await getClientApi.getClientViaKong(request, {
      realm,
      clientId: prepared.clientId,
    });
    getClientAssertions.expectGetClientUnauthorized(result, 'TC_07');
  });

  test('TC_08: request with an invalid access token is rejected', async ({ request }) => {
    const result = await getClientApi.getClientViaKong(request, {
      realm,
      clientId: prepared.clientId,
      accessToken: 'invalid-token',
    });
    getClientAssertions.expectGetClientUnauthorized(result, 'TC_08');
  });

  test('TC_10: user with an unauthorized role is denied', async ({ request }) => {
    const result = await getClientApi.getClientViaKong(request, {
      realm,
      clientId: prepared.clientId,
      accessToken: prepared.accessToken,
    });
    getClientAssertions.expectGetClientUnauthorized(result, 'TC_10');
  });

  test('TC_11: user with an unauthorized partner_id is denied', async ({ request }) => {
    const result = await getClientApi.getClientViaKong(request, {
      realm,
      clientId: prepared.clientId,
      accessToken: prepared.accessToken,
    });
    getClientAssertions.expectGetClientUnauthorized(result, 'TC_11');
  });
});
