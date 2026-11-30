const { test } = require('@playwright/test');
const createClientApi = require('./api-client/create-client');
const getClientApi = require('./api-client/get-client');
const registerApi = require('./api-client/register');
const createClientAssertions = require('./assertions/create-client');
const getClientAssertions = require('./assertions/get-client');
const registerAssertions = require('./assertions/register');
const {
  createClientId,
  createLoginRegistrationData,
} = require('../../dataset/sso/sso-test-data');

async function createClientForTest(
  request,
  {
    clientId = createClientId(),
    clientOptions,
    stepName = 'Setup',
  } = {},
) {
  const createdClient = await createClientApi.createClient(request, clientId, clientOptions);
  createClientAssertions.expectCreateClientSuccess(
    createdClient.response,
    createdClient.body,
    createdClient.payload,
    `${stepName}: create client`,
  );
  return { clientId, createdClient };
}

async function createClientAndRegisterUser(
  request,
  {
    clientId,
    clientPrefix = 'client',
    clientOptions,
    registrationData = createLoginRegistrationData(),
    registrationStatus = 201,
    stepName = 'Setup',
  } = {},
) {
  const client = await createClientForTest(request, {
    clientId: clientId ?? createClientId(clientPrefix),
    clientOptions,
    stepName,
  });
  const registration = await registerApi.register(request, registrationData);
  registerAssertions.expectRegisterSuccess(
    registration.response,
    registration.body,
    registrationStatus,
    `${stepName}: register user`,
  );
  return { ...client, registrationData, registration };
}

async function getClientForTest(
  request,
  clientId,
  clientPayload,
  stepName = 'Setup',
) {
  const result = await getClientApi.getClient(request, clientId);
  getClientAssertions.expectGetClientSuccess(
    result,
    clientPayload,
    `${stepName}: get client`,
  );
  return result;
}

function taggedTest(tags) {
  const tag = process.env.tag;
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
}

module.exports = {
  createClientForTest,
  createClientAndRegisterUser,
  getClientForTest,
  taggedTest,
};
