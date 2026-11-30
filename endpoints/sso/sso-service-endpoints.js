const env = process.env.env || 'dev';
const realm = process.env.PARTNERS_REALM || 'partners';
const directBaseUrl =
  process.env.CORE_AUTHEN_SERVICE ||
  `http://core-authentication-api.${env}-ngw.amaze-x.com`;
const kongHost =
  process.env.CORE_AUTHEN_SERVICE_KONG ||
  `https://${env}-partner-api.amaze-x.com/authentication`;
const normalizedKongHost = kongHost
  .replace(/\/+$/, '')
  .replace(/\/authentication$/, '');
const kongBaseUrl = `${normalizedKongHost}/authentication`;
const authorizationServiceVariable =
  `CORE_AUTHORIZATION_SERVICE_${env.toUpperCase()}`;
const authorizationBaseUrl =
  process.env[authorizationServiceVariable] ||
  process.env.CORE_AUTHORIZATION_SERVICE ||
  `http://core-authorization-api.${env}-ngw.amaze-x.com`;
const normalizedAuthorizationBaseUrl = authorizationBaseUrl.replace(/\/+$/, '');

const SSO_DIRECT_ENDPOINTS = {
  userInfoUrl: `${directBaseUrl}/api/v1/auth/${realm}/userinfo`,
  registerUrl: `${directBaseUrl}/api/v1/auth/${realm}/register`,
  createClientUrl: `${directBaseUrl}/internal/v1/clients/${realm}`,
};

const SSO_KONG_ENDPOINTS = {
  tokenUrl: `https://${env}-partner-api.amaze-x.com/partners/v1/login`,
  loginUrl: `${kongBaseUrl}/api/v1/auth/${realm}/login`,
  logoutUrl: `${kongBaseUrl}/api/v1/auth/${realm}/logout`,
  clientBaseUrl: `${kongBaseUrl}/internal/v1/clients`,
  clientDomain: new URL(normalizedKongHost).hostname,
};

const SSO_AUTHORIZATION_ENDPOINTS = {
  clientsUrl: `${normalizedAuthorizationBaseUrl}/v1/admin/realms/${encodeURIComponent(realm)}/clients`,
  clientGrantsUrl: `${normalizedAuthorizationBaseUrl}/v1/admin/realms/${encodeURIComponent(realm)}/clients/{clientId}/grants`,
  endpointsUrl: `${normalizedAuthorizationBaseUrl}/v1/api-catalog/endpoints`,
  realmGrantsUrl: `${normalizedAuthorizationBaseUrl}/v1/admin/realms/${encodeURIComponent(realm)}/grants`,
  syncOpaUrl: `${normalizedAuthorizationBaseUrl}/internal/opa/sync`,
};

module.exports = {
  SSO_DIRECT_ENDPOINTS,
  SSO_KONG_ENDPOINTS,
  SSO_AUTHORIZATION_ENDPOINTS,
};