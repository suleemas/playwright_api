const { test } = require('@playwright/test');
const registerApi = require('../../commons/sso/api-client/register');
const loginApi = require('../../commons/sso/api-client/login');
const userInfoApi = require('../../commons/sso/api-client/user-info');
const {
  createClientForTest,
  createClientAndRegisterUser,
  getClientForTest,
} = require('../../commons/sso/sso-test-helpers');
const loginAssertions = require('../../commons/sso/assertions/login');
const registerAssertions = require('../../commons/sso/assertions/register');
const userInfoAssertions = require('../../commons/sso/assertions/user-info');
const {
  createClientId,
  createLoginRegistrationData,
} = require('../../dataset/sso/sso-test-data');

async function preparePasswordLogin(request, clientOptions = {}) {
  const setup = await createClientAndRegisterUser(request, {
    clientPrefix: 'login',
    clientOptions: {
      public_client: clientOptions.publicClient ?? true,
      service_accounts_enabled: clientOptions.serviceAccountsEnabled ?? false,
      direct_access_grants_enabled: clientOptions.directAccessGrantsEnabled ?? true,
    },
    stepName: 'Password setup',
  });
  return {
    clientId: setup.clientId,
    registrationData: setup.registrationData,
    clientSecret: setup.createdClient.body.data.client_secret,
  };
}

async function prepareClientCredentialsLogin(request, options = {}) {
  const { clientId, createdClient } = await createClientForTest(request, {
    clientId: createClientId('service'),
    clientOptions: {
      public_client: options.publicClient ?? false,
      service_accounts_enabled: options.serviceAccountsEnabled ?? true,
      direct_access_grants_enabled: options.directAccessGrantsEnabled ?? false,
    },
    stepName: 'Client credentials setup',
  });

  return {
    clientId,
    clientSecret: createdClient.body.data.client_secret ?? null,
    clientPayload: createdClient.payload,
  };
}

async function registerLoginUser(request, stepName) {
  const registrationData = createLoginRegistrationData();
  const result = await registerApi.register(request, registrationData);
  registerAssertions.expectRegisterSuccess(
    result.response,
    result.body,
    201,
    `${stepName}: register user`,
  );
  return registrationData;
}

async function verifyPasswordGrantUserInfo(
  request,
  loginResult,
  registrationData,
  stepName,
  aTid,
) {
  const userInfo = await userInfoApi.requestUserInfo(
    request,
    loginResult.body.data.access_token,
    true,
    { aTid },
  );
  userInfoAssertions.expectUserInfoMatchesRegistration(userInfo, registrationData, stepName);
}

async function verifyClientCredentialsLogin(request, loginResult, preparedClient, stepName) {
  const userInfo = await userInfoApi.requestUserInfo(
    request,
    loginResult.body.data.access_token,
    true,
    { aTid: '776t4376' },
  );
  userInfoAssertions.expectClientCredentialsUserInfo(
    userInfo,
    preparedClient.clientId,
    `${stepName}: user-info`,
  );
  await getClientForTest(
    request,
    preparedClient.clientId,
    preparedClient.clientPayload,
    `${stepName}: verification`,
  );
}

let clientCredentialsClient;

test.describe('SSO Login API - Password Grant', () => {
  test('TC_01: login by username succeeds', async ({ request }) => {
    const prepared = await preparePasswordLogin(request);
    const result = await loginApi.login(request, {
      grant_type: 'password',
      username: prepared.registrationData.username,
      password: prepared.registrationData.password,
      client_id: prepared.clientId,
    });
    loginAssertions.expectLoginSuccess(result, 'password', 'TC_01');
    await verifyPasswordGrantUserInfo(
      request,
      result,
      prepared.registrationData,
      'TC_01: verify user-info',
      '776t4376',
    );
  });

  test('TC_1.1: login by email succeeds', async ({ request }) => {
    const prepared = await preparePasswordLogin(request);
    const result = await loginApi.login(request, {
      grant_type: 'password',
      username: prepared.registrationData.attributes.email,
      password: prepared.registrationData.password,
      client_id: prepared.clientId,
    });
    loginAssertions.expectLoginSuccess(result, 'password', 'TC_1.1');
    await verifyPasswordGrantUserInfo(
      request,
      result,
      prepared.registrationData,
      'TC_1.1: verify user-info',
    );
  });

  test('TC_1.2: email used with username fails for public client', async ({ request }) => {
    const prepared = await preparePasswordLogin(request, {
      publicClient: true,
      serviceAccountsEnabled: false,
      directAccessGrantsEnabled: false,
    });
    const result = await loginApi.login(request, {
      grant_type: 'password',
      username: prepared.registrationData.username,
      password: prepared.registrationData.password,
      client_id: prepared.clientId,
      client_secret: '',
    });
    loginAssertions.expectLoginFailure(result, 'TC_1.2');
  });

  test('TC_02: uppercase password does not match lowercase password', async ({ request }) => {
    const registrationData = await registerLoginUser(request, 'TC_02');
    const result = await loginApi.login(request, {
      grant_type: 'password',
      username: registrationData.username,
      password: registrationData.password.toUpperCase(),
      client_id: 'APPLE_USER',
    });
    loginAssertions.expectLoginFailure(result, 'TC_02');
  });

  test('TC_2.1: invalid password fails', async ({ request }) => {
    const registrationData = await registerLoginUser(request, 'TC_2.1');
    const result = await loginApi.login(request, {
      grant_type: 'password',
      username: registrationData.username,
      password: 'Invalid',
      client_id: 'APPLE_USER',
      client_secret: '',
    });
    loginAssertions.expectLoginFailure(result, 'TC_2.1');
  });

  test('TC_03: disallowed realm fails', async ({ request }) => {
    const data = createLoginRegistrationData();
    const result = await loginApi.login(
      request,
      {
        grant_type: 'password',
        username: data.username,
        password: data.password,
        client_id: 'APPLE_USER',
      },
      { realm: 'AAAAAA' },
    );
    loginAssertions.expectLoginRouteFailure(result, 'TC_03');
  });

  test('TC_07: missing required fields fails', async ({ request }) => {
    const result = await loginApi.login(request, {
      username: 'test_user',
      password: '12345678',
    });
    loginAssertions.expectLoginValidationFailure(result, 'TC_07');
  });

  test('TC_7.1: unsupported field is ignored and login succeeds', async ({ request }) => {
    const prepared = await preparePasswordLogin(request);
    const result = await loginApi.login(request, {
      grant_type: 'password',
      username: prepared.registrationData.username,
      password: prepared.registrationData.password,
      client_id: prepared.clientId,
      UnSupport_Field: 'No_Support',
    });
    loginAssertions.expectLoginSuccess(result, 'password', 'TC_7.1');
    await verifyPasswordGrantUserInfo(
      request,
      result,
      prepared.registrationData,
      'TC_7.1: verify user-info',
    );
  });

  test('TC_08: unsupported grant type fails', async ({ request }) => {
    const result = await loginApi.login(request, {
      grant_type: 'Unsupport_grant_type',
      username: 'No_Data',
      password: 'Jj12345678',
      client_id: 'APPLE_USER',
      client_secret: '',
    });
    loginAssertions.expectLoginValidationFailure(result, 'TC_08');
  });

  test('TC_8.1: unknown client id fails', async ({ request }) => {
    const result = await loginApi.login(request, {
      grant_type: 'password',
      username: 'test_user',
      password: 'Jj12345678',
      client_id: 'No_Data',
      client_secret: '',
    });
    loginAssertions.expectLoginFailure(result, 'TC_8.1');
  });

  test('TC_8.2: unknown client secret fails', async ({ request }) => {
    const result = await loginApi.login(request, {
      grant_type: 'password',
      username: 'test_user',
      password: 'Jj12345678',
      client_id: 'APPLE_POS',
      client_secret: 'No_Data',
    });
    loginAssertions.expectLoginFailure(result, 'TC_8.2');
  });

  test('TC_8.3: non-existent username fails', async ({ request }) => {
    const result = await loginApi.login(request, {
      grant_type: 'password',
      username: 'No_Data',
      password: 'Jj12345678',
      client_id: 'APPLE_USER',
      client_secret: '',
    });
    loginAssertions.expectLoginFailure(result, 'TC_8.3');
  });

  test('TC_11: password grant with username and client secret succeeds', async ({ request }) => {
    const prepared = await preparePasswordLogin(request, {
      publicClient: false,
      serviceAccountsEnabled: false,
      directAccessGrantsEnabled: true,
    });
    const result = await loginApi.login(
      request,
      {
        grant_type: 'password',
        username: prepared.registrationData.username,
        password: prepared.registrationData.password,
        client_id: prepared.clientId,
        client_secret: prepared.clientSecret,
      },
      { aTid: 'sdsadsadsad' },
    );
    loginAssertions.expectLoginSuccess(result, 'password', 'TC_11');
    await verifyPasswordGrantUserInfo(
      request,
      result,
      prepared.registrationData,
      'TC_11: verify user-info',
      '776t4376',
    );
  });

  test('TC_12: password grant without client secret fails', async ({ request }) => {
    const prepared = await preparePasswordLogin(request, {
      publicClient: false,
      serviceAccountsEnabled: false,
      directAccessGrantsEnabled: true,
    });
    const result = await loginApi.login(request, {
      grant_type: 'password',
      username: prepared.registrationData.username,
      password: prepared.registrationData.password,
      client_id: prepared.clientId,
    });
    loginAssertions.expectLoginFailure(result, 'TC_12');
  });

  test('TC_13: password grant with invalid client secret fails', async ({ request }) => {
    const prepared = await preparePasswordLogin(request, {
      publicClient: false,
      serviceAccountsEnabled: false,
      directAccessGrantsEnabled: true,
    });
    const result = await loginApi.login(
      request,
      {
        grant_type: 'password',
        username: prepared.registrationData.username,
        password: prepared.registrationData.password,
        client_id: prepared.clientId,
        client_secret: 'Invalid_client_secret',
      },
      { aTid: 'sdsadsadsad' },
    );
    loginAssertions.expectLoginFailure(result, 'TC_13');
  });
});

test.describe('SSO Login API - Client Credentials Grant', () => {
  test('TC_01: valid client credentials succeed', async ({ request }) => {
    const preparedClient = await prepareClientCredentialsLogin(request);
    const result = await loginApi.login(request, {
      grant_type: 'client_credentials',
      client_id: preparedClient.clientId,
      client_secret: preparedClient.clientSecret,
    });
    loginAssertions.expectLoginSuccess(result, 'client_credentials', 'Client Credentials TC_01');
    await verifyClientCredentialsLogin(
      request,
      result,
      preparedClient,
      'Client Credentials TC_01',
    );
  });

  test('TC_02: invalid realm fails', async ({ request }) => {
    const result = await loginApi.login(
      request,
      {
        grant_type: 'client_credentials',
        client_id: 'No_Data',
        client_secret: 'No_Data',
      },
      { realm: 'Invalid_realm' },
    );
    loginAssertions.expectLoginRouteFailure(result, 'Client Credentials TC_02');
  });

  test('TC_03: missing client credentials fields fail', async ({ request }) => {
    const result = await loginApi.login(request, {
      grant_type: 'client_credentials',
    });
    loginAssertions.expectLoginValidationFailure(result, 'Client Credentials TC_03');
  });

  test('TC_3.1: unsupported fields are ignored and login succeeds', async ({ request }) => {
    const preparedClient = await prepareClientCredentialsLogin(request, {
      directAccessGrantsEnabled: true,
    });
    clientCredentialsClient = preparedClient;
    const result = await loginApi.login(request, {
      grant_type: 'client_credentials',
      client_id: preparedClient.clientId,
      client_secret: preparedClient.clientSecret,
      UnSupport_Field: 'No_Support',
      ทดสอบฟิวส์: 'ไทย',
    });
    loginAssertions.expectLoginSuccess(result, 'client_credentials', 'Client Credentials TC_3.1');
    await verifyClientCredentialsLogin(
      request,
      result,
      preparedClient,
      'Client Credentials TC_3.1',
    );
  });

  test('TC_04: unknown client id fails', async ({ request }) => {
    const result = await loginApi.login(request, {
      grant_type: 'client_credentials',
      client_id: 'invalid_client_id',
      client_secret: 'No_Data',
    });
    loginAssertions.expectLoginFailure(result, 'Client Credentials TC_04');
  });

  test('TC_4.1: unknown client secret fails', async ({ request }) => {
    if (!clientCredentialsClient) {
      throw new Error(
        'Client Credentials TC_4.1 requires TC_3.1 to run first, matching the Postman rand_client flow',
      );
    }
    const result = await loginApi.login(request, {
      grant_type: 'client_credentials',
      client_id: clientCredentialsClient.clientId,
      client_secret: 'invalid_client_id',
    });
    loginAssertions.expectLoginFailure(result, 'Client Credentials TC_4.1');
  });

  test('TC_4.2: uppercase client credentials fail', async ({ request }) => {
    const preparedClient = await prepareClientCredentialsLogin(request, {
      directAccessGrantsEnabled: true,
    });
    const result = await loginApi.login(request, {
      grant_type: 'client_credentials',
      client_id: preparedClient.clientId.toUpperCase(),
      client_secret: preparedClient.clientSecret.toUpperCase(),
    });
    loginAssertions.expectLoginFailure(result, 'Client Credentials TC_4.2');
  });

  test('TC_07: public client without client secret fails validation', async ({ request }) => {
    const preparedClient = await prepareClientCredentialsLogin(request, {
      publicClient: true,
      serviceAccountsEnabled: false,
      directAccessGrantsEnabled: true,
    });
    const result = await loginApi.login(request, {
      grant_type: 'client_credentials',
      client_id: preparedClient.clientId,
      client_secret: '',
    });
    loginAssertions.expectLoginValidationFailure(result, 'Client Credentials TC_07');
  });
});
