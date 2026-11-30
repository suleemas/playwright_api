const {
  SSO_DIRECT_ENDPOINTS,
  SSO_KONG_ENDPOINTS,
} = require('../../../endpoints/sso/sso-service-endpoints');
const { getJson } = require('./json-http');
const { withRealm } = require('./realm-url');

async function getClient(request, clientId, realm, accessToken) {
  const baseUrl = withRealm(SSO_DIRECT_ENDPOINTS.createClientUrl, realm);
  const headers = accessToken === undefined
    ? {}
    : { Authorization: `Bearer ${accessToken}` };
  const result = await getJson(request, `${baseUrl}/${clientId}`, headers);
  return {
    ...result,
    clientId,
  };
}

function getKongClientUrl(realm, clientId, trailingSlash = false) {
  const path = [realm, clientId]
    .filter((part) => part !== undefined && part !== null)
    .map(encodeURIComponent)
    .join('/');
  const suffix = path ? `/${path}` : '';
  return `${SSO_KONG_ENDPOINTS.clientBaseUrl}${suffix}${trailingSlash ? '/' : ''}`;
}

async function getClientViaKong(
  request,
  { realm, clientId, accessToken, trailingSlash = false } = {},
) {
  const headers = accessToken === undefined
    ? {}
    : { Authorization: `Bearer ${accessToken}` };
  const result = await getJson(
    request,
    getKongClientUrl(realm, clientId, trailingSlash),
    headers,
  );
  return {
    ...result,
    clientId,
    realm,
  };
}

module.exports = {
  getClient,
  getKongClientUrl,
  getClientViaKong,
};
