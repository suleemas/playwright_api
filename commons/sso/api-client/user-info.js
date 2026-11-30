const {
  SSO_DIRECT_ENDPOINTS,
  SSO_KONG_ENDPOINTS,
} = require('../../../endpoints/sso/sso-service-endpoints');
const { SSO_TOKEN_REQUEST_DATA } = require('../../../dataset/sso/sso-authentication-data');
const { getJson } = require('./json-http');

async function requestAccessToken(request) {
  const tokenResponse = await request.post(SSO_KONG_ENDPOINTS.tokenUrl, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    form: SSO_TOKEN_REQUEST_DATA.tokenRequest,
  });
  return { tokenResponse, tokenBody: await tokenResponse.json() };
}

async function requestUserInfo(
  request,
  accessToken,
  includeAuthorization = true,
  options = {},
) {
  const headers = {};
  if (includeAuthorization) headers.Authorization = `Bearer ${accessToken}`;
  if (options.aTid) headers['A-tid'] = options.aTid;
  return getJson(request, SSO_DIRECT_ENDPOINTS.userInfoUrl, headers);
}

module.exports = { requestAccessToken, requestUserInfo };
