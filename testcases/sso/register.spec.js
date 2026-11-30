const { test } = require('@playwright/test');
const registerApi = require('../../commons/sso/api-client/register');
const loginApi = require('../../commons/sso/api-client/login');
const userInfoApi = require('../../commons/sso/api-client/user-info');
const {
  createClientAndRegisterUser,
  taggedTest,
} = require('../../commons/sso/sso-test-helpers');
const registerAssertions = require('../../commons/sso/assertions/register');
const loginAssertions = require('../../commons/sso/assertions/login');
const userInfoAssertions = require('../../commons/sso/assertions/user-info');
const {
  createRegistrationData,
  createRequiredRegistrationData,
} = require('../../dataset/sso/sso-test-data');

test.describe('SSO Register API', () => {
  async function registerAndVerifyUser(request, registrationData, testCase, options = {}) {
    const { clientId } = await createClientAndRegisterUser(request, {
      registrationData,
      stepName: testCase,
    });

    const login = await loginApi.login(
      request,
      {
        grant_type: 'password',
        username: registrationData.username,
        password: registrationData.password,
        client_id: clientId,
      },
      { includeATid: options.includeLoginATid !== false },
    );
    loginAssertions.expectLoginAccessToken(login, `${testCase}: login`);

    const userInfo = await userInfoApi.requestUserInfo(
      request,
      login.body.data.access_token,
      true,
      { aTid: options.userInfoATid },
    );
    userInfoAssertions.expectUserInfoMatchesRegistration(
      userInfo,
      registrationData,
      testCase,
      {
        exactShape: options.exactShape,
        requiredFieldsOnly: options.requiredFieldsOnly,
      },
    );
  }

  taggedTest(['smoke', 'regression'])('TC_01: should register and verify all valid fields', async ({ request }) => {
    await registerAndVerifyUser(request, createRegistrationData(), 'TC_01');
  });

  taggedTest(['regression'])('TC_1.1: should ignore unknown root and attribute fields', async ({ request }) => {
    const data = createRegistrationData({
      extraFields: { Unknown_field: 'Check_data' },
    });
    data.attributes.Unknown_field1 = 'Check_data';
    await registerAndVerifyUser(request, data, 'TC_1.1', {
      includeLoginATid: false,
      userInfoATid: 'Testttt',
      exactShape: true,
    });
  });

  taggedTest(['regression'])('TC_1.2: should accept duplicate roles', async ({ request }) => {
    const data = createRegistrationData();
    data.attributes.role = ['user', 'user'];
    await registerAndVerifyUser(request, data, 'TC_1.2');
  });

  taggedTest(['smoke', 'regression'])('TC_02: should register with only required fields', async ({ request }) => {
    const data = createRequiredRegistrationData();
    await registerAndVerifyUser(request, data, 'TC_02', {
      includeLoginATid: false,
      exactShape: true,
      requiredFieldsOnly: true,
    });
  });

  taggedTest(['regression'])('TC_2.1: should reject a body containing only optional fields', async ({ request }) => {
    const data = createRegistrationData({
      attributes: {
        first_name: 'Test',
        last_name: 'สมหมาย',
        email: `user_${Date.now()}@gmail.com`,
        phone: '+66812345678',
        partner_id: 'partner-01',
        role: ['cashier'],
      },
    });
    delete data.username;
    delete data.password;
    delete data.confirm_password;
    const result = await registerApi.register(request, data);
    registerAssertions.expectRegisterValidationError(result.response, result.body);
  });

  taggedTest(['regression'])('TC_03: should reject a realm outside the allowlist', async ({ request }) => {
    const data = createRegistrationData();
    data.attributes.role = ['cashier'];
    const result = await registerApi.register(request, data, 'AAAAAA888');
    registerAssertions.expectRegisterError(
      result.response,
      result.body,
      400,
      'Invalid realm.',
      'invalid_realm',
    );
  });

  taggedTest(['regression'])('TC_04: should reject mismatched password confirmation', async ({ request }) => {
    const result = await registerApi.register(
      request,
      createRegistrationData({
        password: '12345678',
        confirm_password: '8888888AAAA',
      }),
    );
    registerAssertions.expectRegisterValidationError(result.response, result.body);
  });

  taggedTest(['regression'])('TC_4.1: should reject password shorter than 8 characters', async ({ request }) => {
    const result = await registerApi.register(
      request,
      createRegistrationData({
        password: '123456',
        confirm_password: '123456',
      }),
    );
    registerAssertions.expectRegisterValidationError(result.response, result.body);
  });

  taggedTest(['regression'])('TC_05: should reject phone without plus sign', async ({ request }) => {
    const result = await registerApi.register(
      request,
      createRegistrationData({
        attributes: { phone: '661234567811' },
      }),
    );
    registerAssertions.expectRegisterError(
      result.response,
      result.body,
      400,
      'Invalid phone number.',
      'invalid_phone_number',
    );
  });

  taggedTest(['regression'])('TC_5.1: should reject phone containing letters', async ({ request }) => {
    const data = createRegistrationData();
    data.attributes.phone = '+6681234fsajk';
    data.attributes.role = ['cashier'];
    const result = await registerApi.register(request, data);
    registerAssertions.expectRegisterError(
      result.response,
      result.body,
      400,
      'Invalid phone number.',
      'invalid_phone_number',
    );
  });

  taggedTest(['regression'])('TC_06: should reject invalid email format', async ({ request }) => {
    const result = await registerApi.register(
      request,
      createRegistrationData({
        attributes: { email: 'InvalidEmail.com' },
      }),
    );
    registerAssertions.expectRegisterValidationError(result.response, result.body);
  });

  taggedTest(['regression'])('TC_07: should reject an existing username', async ({ request }) => {
    const initialData = createRegistrationData({
      username: 'Test_Username_Dup',
    });
    await registerApi.register(request, initialData);
    const duplicateData = createRegistrationData({
      username: 'Test_Username_Dup',
    });
    const duplicate = await registerApi.register(request, duplicateData);
    registerAssertions.expectRegisterError(
      duplicate.response,
      duplicate.body,
      409,
      'User already exists.',
      'user_already_exists',
    );
  });

  taggedTest(['regression'])('TC_7.1: should reject an existing email', async ({ request }) => {
    const initialData = createRegistrationData({
      email: 'Email_Dup@gmail.com',
    });
    await registerApi.register(request, initialData);
    const duplicateData = createRegistrationData({
      email: 'Email_Dup@gmail.com',
    });
    const duplicate = await registerApi.register(request, duplicateData);
    registerAssertions.expectRegisterError(
      duplicate.response,
      duplicate.body,
      409,
      'User already exists.',
      'user_already_exists',
    );
  });
});
