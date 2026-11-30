const {
  SSO_AUTHORIZATION_ENDPOINTS,
} = require('../../../endpoints/sso/sso-service-endpoints');
const { deleteJson, getJson, postJson } = require('./json-http');

function getHeaders(requestId, includeRequestId = true) {
  const environment = (process.env.env || 'dev').toUpperCase();
  const environmentVariable = `CORE_AUTHORIZATION_ACTOR_${environment}`;
  const actor = (
    process.env[environmentVariable] ||
    process.env.CORE_AUTHORIZATION_ACTOR ||
    'Test'
  ).trim() || 'Test';

  const headers = {
    'Content-Type': 'application/json',
    'X-Actor': actor,
  };
  if (includeRequestId) headers['X-Request-ID'] = requestId;
  return headers;
}

function validateConfiguration() {
  new URL(SSO_AUTHORIZATION_ENDPOINTS.clientsUrl);
  getHeaders(undefined, false);
}

async function createClientRecord(request, clientId, requestId) {
  return postJson(
    request,
    SSO_AUTHORIZATION_ENDPOINTS.clientsUrl,
    {
      client_id: clientId,
      name: 'Insert Permission client_id in DB',
      is_active: true,
    },
    getHeaders(requestId),
  );
}

async function createEndpoint(request, payload, requestId) {
  return postJson(
    request,
    SSO_AUTHORIZATION_ENDPOINTS.endpointsUrl,
    payload,
    getHeaders(requestId),
  );
}

async function listEndpoints(request, method = 'GET') {
  const url = new URL(SSO_AUTHORIZATION_ENDPOINTS.endpointsUrl);
  url.searchParams.set('page', '1');
  url.searchParams.set('page_size', '20');
  url.searchParams.set('method', method);
  return getJson(request, url.toString());
}

async function createEndpointAndFind(request, endpoint, requestId) {
  await createEndpoint(request, { endpoints: [endpoint] }, requestId);

  const listResult = await listEndpoints(request, endpoint.method);
  const items = listResult.body?.data?.items;
  const foundEndpoint = Array.isArray(items)
    ? items.find((item) =>
        item.path === endpoint.path &&
        item.attributes?.partner_id === endpoint.attributes?.partner_id &&
        Array.isArray(item.attributes?.role) &&
        (endpoint.attributes?.role ?? []).every((role) =>
          item.attributes.role.includes(role),
        ),
      )
    : undefined;

  return { listResult, items, endpoint: foundEndpoint };
}

async function grantRealm(request, endpointId, requestId) {
  return postJson(
    request,
    SSO_AUTHORIZATION_ENDPOINTS.realmGrantsUrl,
    { endpoint_id: endpointId },
    getHeaders(requestId, false),
  );
}

async function grantClient(request, clientId, endpointId, requestId) {
  const url = SSO_AUTHORIZATION_ENDPOINTS.clientGrantsUrl.replace(
    '{clientId}',
    encodeURIComponent(clientId),
  );
  return postJson(
    request,
    url,
    { endpoint_id: endpointId },
    getHeaders(requestId, false),
  );
}

async function syncOpa(request, requestId) {
  return postJson(
    request,
    SSO_AUTHORIZATION_ENDPOINTS.syncOpaUrl,
    { sync_type: 'full' },
    getHeaders(requestId),
  );
}

async function deleteEndpoint(request, endpointId, requestId) {
  return deleteJson(
    request,
    SSO_AUTHORIZATION_ENDPOINTS.endpointsUrl,
    {
      headers: getHeaders(requestId),
      data: { ids: [endpointId] },
    },
  );
}

module.exports = {
  validateConfiguration,
  createClientRecord,
  createEndpoint,
  listEndpoints,
  createEndpointAndFind,
  grantRealm,
  grantClient,
  syncOpa,
  deleteEndpoint,
};
