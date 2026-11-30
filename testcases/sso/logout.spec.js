const { test } = require('@playwright/test');
const loginApi = require('../../commons/sso/api-client/login');
const logoutApi = require('../../commons/sso/api-client/logout');
const userInfoApi = require('../../commons/sso/api-client/user-info');
const {
  createClientAndRegisterUser,
} = require('../../commons/sso/sso-test-helpers');
const loginAssertions = require('../../commons/sso/assertions/login');
const logoutAssertions = require('../../commons/sso/assertions/logout');
const userInfoAssertions = require('../../commons/sso/assertions/user-info');

async function prepareLogout(request, options = {}) {
  const clientOptions = {
    public_client: options.publicClient ?? false,
    service_accounts_enabled: options.serviceAccountsEnabled ?? false,
    direct_access_grants_enabled: options.directAccessGrantsEnabled ?? true,
  };
  const { clientId, registrationData, createdClient } = await createClientAndRegisterUser(request, {
    clientPrefix: 'logout',
    clientOptions,
    stepName: 'Logout setup',
  });

  const loginPayload = {
    grant_type: 'password',
    username: registrationData.username,
    password: registrationData.password,
    client_id: clientId,
  };
  if (!clientOptions.public_client) {
    loginPayload.client_secret = createdClient.body.data.client_secret;
  } else {
    loginPayload.client_secret = '';
  }

  const login = await loginApi.login(request, loginPayload, { aTid: 'sdsadsadsad' });
  loginAssertions.expectLoginSuccess(login, 'password', 'Logout setup: login');

  const userInfo = await userInfoApi.requestUserInfo(
    request,
    login.body.data.access_token,
    true,
    { aTid: '776t4376' },
  );
  userInfoAssertions.expectUserInfoMatchesRegistration(
    userInfo,
    registrationData,
    'Logout setup: verify user-info before logout',
  );

  return {
    clientId,
    clientSecret: loginPayload.client_secret,
    registrationData,
    accessToken: login.body.data.access_token,
    refreshToken: login.body.data.refresh_token,
  };
}

test.describe('SSO Logout API', () => {
  test('TC_01: logout with valid client credentials succeeds', async ({ request }) => {
    const prepared = await prepareLogout(request);
    const result = await logoutApi.logout(request, {
      refresh_token: prepared.refreshToken,
      client_id: prepared.clientId,
      client_secret: prepared.clientSecret,
    });
    logoutAssertions.expectLogoutSuccess(result, 'TC_01');

    const userInfo = await userInfoApi.requestUserInfo(
      request,
      prepared.accessToken,
      true,
      { aTid: '776t4376' },
    );
    userInfoAssertions.expectUserInfoErrorResponse(
      userInfo.response,
      userInfo.body,
      'The provided token is invalid or has expired.',
      'invalid_token_expired',
      'TC_01: verify access token is rejected',
    );
  });

  test('TC_1.1: logout without usable client secret succeeds for public client', async ({ request }) => {
    const prepared = await prepareLogout(request, {
      publicClient: true,
      serviceAccountsEnabled: false,
      directAccessGrantsEnabled: true,
    });
    const result = await logoutApi.logout(request, {
      refresh_token: prepared.refreshToken,
      client_id: prepared.clientId,
      client_secret: prepared.clientSecret,
    });
    logoutAssertions.expectLogoutSuccess(result, 'TC_1.1');

    const userInfo = await userInfoApi.requestUserInfo(
      request,
      prepared.accessToken,
      true,
      { aTid: '776t4376' },
    );
    userInfoAssertions.expectUserInfoErrorResponse(
      userInfo.response,
      userInfo.body,
      'The provided token is invalid or has expired.',
      'invalid_token_expired',
      'TC_1.1: verify access token is rejected',
    );
  });

  test('TC_02: logout fails for a realm outside the allowlist', async ({ request }) => {
    const result = await logoutApi.logout(
      request,
      {
        refresh_token: 'refresh-token',
        client_id: 'client-id',
        client_secret: 'client-secret',
      },
      { realm: 'Invalid_realm' },
    );
    logoutAssertions.expectLogoutRouteFailure(result, 'TC_02');
  });

  test('TC_09: access token used as refresh token fails', async ({ request }) => {
    const prepared = await prepareLogout(request);
    const result = await logoutApi.logout(request, {
      refresh_token: prepared.accessToken,
      client_id: prepared.clientId,
      client_secret: prepared.clientSecret,
    });
    logoutAssertions.expectLogoutFailure(result, 'TC_09');
  });

  test('TC_10: logout twice succeeds for both requests', async ({ request }) => {
    const prepared = await prepareLogout(request);
    const payload = {
      refresh_token: prepared.refreshToken,
      client_id: prepared.clientId,
      client_secret: prepared.clientSecret,
    };

    const firstLogout = await logoutApi.logout(request, payload);
    logoutAssertions.expectLogoutSuccess(firstLogout, 'TC_10: first logout');

    const secondLogout = await logoutApi.logout(request, payload);
    logoutAssertions.expectLogoutSuccess(secondLogout, 'TC_10: second logout');

    const userInfo = await userInfoApi.requestUserInfo(
      request,
      prepared.accessToken,
      true,
      { aTid: '776t4376' },
    );
    userInfoAssertions.expectUserInfoErrorResponse(
      userInfo.response,
      userInfo.body,
      'The provided token is invalid or has expired.',
      'invalid_token_expired',
      'TC_10: verify access token is rejected',
    );
  });

  test('TC_15: unspecified field is ignored and logout succeeds', async ({ request }) => {
    const prepared = await prepareLogout(request);
    const result = await logoutApi.logout(request, {
      refresh_token: prepared.refreshToken,
      client_id: prepared.clientId,
      client_secret: prepared.clientSecret,
      Field_Invalid: 'Un Support',
    });
    logoutAssertions.expectLogoutSuccess(result, 'TC_15');

    const userInfo = await userInfoApi.requestUserInfo(
      request,
      prepared.accessToken,
      true,
      { aTid: '776t4376' },
    );
    userInfoAssertions.expectUserInfoErrorResponse(
      userInfo.response,
      userInfo.body,
      'The provided token is invalid or has expired.',
      'invalid_token_expired',
      'TC_15: verify access token is rejected',
    );
  });
});
