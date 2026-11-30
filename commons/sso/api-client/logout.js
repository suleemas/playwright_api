const { SSO_KONG_ENDPOINTS } = require('../../../endpoints/sso/sso-service-endpoints');
const { postJson } = require('./json-http');
const { withRealm } = require('./realm-url');

async function logout(request, payload, options = {}) {
  const url = withRealm(SSO_KONG_ENDPOINTS.logoutUrl, options.realm, 1);
  const headers = {};
  if (options.aTid) headers.A_tid = options.aTid;
  return postJson(request, url, payload, headers);
}

module.exports = { logout };
