const { test } = require('@playwright/test');
const api = require('../../commons/sso/api-client/create-client');
const { getClientForTest, taggedTest } = require('../../commons/sso/sso-test-helpers');
const assertions = require('../../commons/sso/assertions/create-client');
const {
  createClientId,
  createPublicClientPayload,
  createPosClientPayload,
} = require('../../dataset/sso/sso-test-data');

test.describe('SSO Create Client API', () => {
  taggedTest(['smoke', 'regression'])('TC_01: client_id is required', async ({ request }) => {
    const payload = createPublicClientPayload(undefined, {
      description: ' ',
      attributes: { partner_id: 'partner-01', role: ['user'] },
    });
    delete payload.client_id;

    const result = await api.createClient(request, payload);
    assertions.expectCreateClientValidationError(
      result.response,
      result.body,
      'TC_01',
    );
  });

  const publicClientCases = [
    { testcase: 'TC_11', name: 'create public client', attributes: undefined },
    {
      testcase: 'TC_12',
      name: 'create public client with attributes',
      attributes: { partner_id: 'partner-01', role: ['user'] },
    },
  ];

  for (const testCase of publicClientCases) {
    taggedTest(['smoke', 'regression'])(`${testCase.testcase}: ${testCase.name}`, async ({ request }) => {
      const payload = createPublicClientPayload(createClientId('public'), {
        attributes: testCase.attributes,
      });
      if (!testCase.attributes) delete payload.attributes;

      const created = await api.createClient(request, payload);
      assertions.expectCreateClientSuccess(
        created.response,
        created.body,
        created.payload,
        testCase.testcase,
      );

      await getClientForTest(
        request,
        payload.client_id,
        created.payload,
        `${testCase.testcase}: verification`,
      );
    });
  }

  taggedTest(['smoke', 'regression'])('TC_13: invalid realm is rejected', async ({ request }) => {
    const payload = createPublicClientPayload(createClientId('realm'));
    const result = await api.createClient(request, payload, {
      realm: 'invalid-realm',
    });

    assertions.expectCreateClientError(
      result.response,
      result.body,
      400,
      'Invalid realm.',
      'invalid_realm',
      'TC_13',
    );
  });

  taggedTest(['smoke', 'regression'])('TC_14: duplicate client_id is rejected', async ({ request }) => {
    const payload = createPublicClientPayload(createClientId('duplicate'), {
      description: 'role start',
    });

    const firstResult = await api.createClient(request, payload);
    assertions.expectCreateClientSuccess(
      firstResult.response,
      firstResult.body,
      firstResult.payload,
      'TC_14: first create',
    );

    const duplicateResult = await api.createClient(request, {
      ...payload,
      description: ' ',
    });
    assertions.expectCreateClientError(
      duplicateResult.response,
      duplicateResult.body,
      409,
      'Client already exists.',
      'client_already_exists',
      'TC_14: duplicate create',
    );
  });

  const posClientCases = [
    {
      testcase: 'TC_15',
      attributes: { partner_id: 'partner-01', role: ['user'] },
      directAccessGrants: false,
    },
    {
      testcase: 'TC_16',
      attributes: {
        first_name: 'No Save Data',
        email: 'NoData@gmail.com',
        partner_id: 'partner-01',
        role: ['user'],
      },
      directAccessGrants: false,
    },
    {
      testcase: 'TC_17',
      attributes: { partner_id: 'partner-01', role: ['user', 'user'] },
      directAccessGrants: true,
    },
  ];

  for (const testCase of posClientCases) {
    taggedTest(['smoke', 'regression'])(`${testCase.testcase}: create confidential POS client`,
      async ({ request }) => {
        const payload = createPosClientPayload(createClientId('pos'), {
          direct_access_grants_enabled: testCase.directAccessGrants,
          attributes: testCase.attributes,
        });

        const created = await api.createClient(request, payload);
        assertions.expectCreateClientSuccess(
          created.response,
          created.body,
          created.payload,
          testCase.testcase,
        );

        await getClientForTest(
          request,
          payload.client_id,
          created.payload,
          `${testCase.testcase}: verification`,
        );
      },
    );
  }

  taggedTest(['smoke', 'regression'])('TC_18: missing boolean fields use defaults', async ({ request }) => {
    const payload = {
      client_id: createClientId('defaults'),
      name: 'Register Client',
      description: 'ทดสอบ add Client',
    };

    const created = await api.createClient(request, payload);
    assertions.expectCreateClientSuccess(
      created.response,
      created.body,
      created.payload,
      'TC_18',
    );

    await getClientForTest(request, payload.client_id, created.payload, 'TC_18: verification');
  });

  taggedTest(['smoke', 'regression'])('TC_19: missing name defaults to client_id', async ({ request }) => {
    const payload = { client_id: createClientId('name-default') };

    const created = await api.createClient(request, payload);
    assertions.expectCreateClientSuccess(
      created.response,
      created.body,
      created.payload,
      'TC_19',
    );

    await getClientForTest(request, payload.client_id, created.payload, 'TC_19: verification');
  });

  taggedTest(['smoke', 'regression'])('TC_20: conflicting public and service account values are rejected',
    async ({ request }) => {
      const payload = {
        client_id: createClientId('conflict'),
        public_client: true,
        service_accounts_enabled: true,
      };

      const result = await api.createClient(request, payload);
      assertions.expectCreateClientValidationError(
        result.response,
        result.body,
        'TC_20',
      );
    },
  );
});
