const { SSO_DIRECT_ENDPOINTS } = require('../../../endpoints/sso/sso-service-endpoints');
const { createPublicClientPayload } = require('../../../dataset/sso/sso-test-data');
const { postJson } = require('./json-http');
const { withRealm } = require('./realm-url');

async function createClient(request, clientId, options = {}) {
  const payload =
    typeof clientId === 'object'
      ? { ...clientId }
      : createPublicClientPayload(clientId, {
          public_client: options.public_client ?? true,
          service_accounts_enabled: options.service_accounts_enabled ?? false,
          direct_access_grants_enabled: options.direct_access_grants_enabled ?? true,
        });
  const url = withRealm(SSO_DIRECT_ENDPOINTS.createClientUrl, options.realm);
  const result = await postJson(request, url, payload);
  return {
    ...result,
    payload,
  };
}

module.exports = { createClient };
