const { SSO_DIRECT_ENDPOINTS } = require('../../../endpoints/sso/sso-service-endpoints');
const { postJson } = require('./json-http');
const { withRealm } = require('./realm-url');

async function register(request, body, realm) {
  const url = withRealm(SSO_DIRECT_ENDPOINTS.registerUrl, realm, 1);
  return postJson(request, url, body);
}

module.exports = { register };
