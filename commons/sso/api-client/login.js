const { SSO_KONG_ENDPOINTS } = require('../../../endpoints/sso/sso-service-endpoints');
const { postJson, postKongJson } = require('./json-http');
const { withRealm } = require('./realm-url');

async function login(request, payload, options = {}) {
  const url = withRealm(SSO_KONG_ENDPOINTS.loginUrl, options.realm, 1);
  const post = options.includeATid === false ? postJson : postKongJson;
  const headers = {};
  if (options.includeATid !== false) headers.A_tid = options.aTid;
  return post(request, url, payload, headers);
}

module.exports = { login };
