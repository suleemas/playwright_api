const { test } = require('@playwright/test');
const { expect, setAssertionEndpoint } = require('../../../../report/expect-report');
const {
  AZP_14773_PROMOTION_ENDPOINTS,
} = require('../../../../endpoints/promotion/AZP-14773_process_s3_file_Import_create_update/endpoints');

const requestBody = (filename = 'test/promotions20260209194005_all_success.csv') => ({
  function: 'import_lotuss_promotion',
  data: { filename },
});

const validationCases = [
  {
    group: 'Validate Header: Seller-ID',
    name: 'process_s3_file - Missing field',
    sellerId: null,
    body: requestBody(),
    message: 'Invalid Seller-Id',
  },
  {
    group: 'Validate Header: Seller-ID',
    name: 'process_s3_file - Empty value',
    sellerId: '',
    body: requestBody(),
    message: 'Invalid Seller-Id',
    optionalFields: true,
  },
  {
    group: 'Validate Body not json',
    name: 'process_s3_file',
    sellerId: null,
    rawBody: '',
    message: 'Unable to parse request body',
  },
  {
    group: 'Validate Body: function',
    name: 'process_s3_file - Missing field',
    sellerId: '92',
    body: { data: { filename: 'test/promotions20260209194005_all_success.csv' } },
    message: 'Invalid Request Body',
  },
  {
    group: 'Validate Body: function',
    name: 'process_s3_file - Empty value',
    sellerId: '92',
    body: { function: '', data: { filename: 'test/promotions20260209194005_all_success.csv' } },
    message: 'Invalid Request Body',
    optionalFields: true,
  },
  {
    group: 'Validate Body: function',
    name: 'process_s3_file - Incorrect type',
    sellerId: '92',
    body: { function: 1234, data: { filename: 'test/promotions20260209194005_all_success.csv' } },
    message: 'Unable to parse request body',
  },
  {
    group: 'Validate Body: function',
    name: 'process_s3_file - Incorrect function',
    sellerId: '92',
    body: { function: 'import_process_s3_lotuss_promotion', data: { filename: 'test/promotions20260209194005_all_success.csv' } },
    message: 'Invalid Function',
  },
  {
    group: 'Validate Body: data.filename',
    name: 'process_s3_file - Missing field',
    sellerId: '92',
    body: { function: 'import_lotuss_promotion', data: {} },
    message: 'Invalid Request Body',
  },
  {
    group: 'Validate Body: data.filename',
    name: 'process_s3_file - Empty value',
    sellerId: '92',
    body: { function: '', data: { filename: '' } },
    message: 'Invalid Request Body',
    optionalFields: true,
  },
  {
    group: 'Validate Body: data.filename',
    name: 'process_s3_file - Incorrect type',
    sellerId: '92',
    body: { function: 'import_lotuss_promotion', data: { filename: true } },
    message: 'Unable to parse request body',
  },
  {
    group: 'Validate Body: data.filename',
    name: 'process_s3_file - Incorrect type file (import_lotuss_promotion)',
    sellerId: '92',
    body: { function: 'import_lotuss_promotion', data: { filename: 'test/promotions20260209194005_all_success.json' } },
    message: 'Invalid file type',
  },
  {
    group: 'Validate Body: data.filename',
    name: 'process_s3_file - Incorrect type file (create_multiple_promotion)',
    sellerId: '92',
    body: { function: 'create_multiple_promotion', data: { filename: 'test/create_multiple_ver_short.csv', event_name: 'test_event' } },
    message: 'Invalid file type',
  },
  {
    group: 'Validate Body: data.filename',
    name: 'process_s3_file - Incorrect type file (update_multiple_promotion)',
    sellerId: '92',
    body: { function: 'update_multiple_promotion', data: { filename: 'test/create_multiple_ver_short.csv' } },
    message: 'Invalid file type',
  },
  {
    group: 'Validate Body: data.event_name when incorrect type',
    name: 'process_s3_file',
    sellerId: null,
    body: { function: 'create_multiple_promotion', data: { filename: 'test/create_multiple_ver_short.json', event_name: 1234 } },
    message: 'Unable to parse request body',
  },
];

function createATid() {
  const currentInstance = process.env.HPC_CURRENT_INSTANCE || 'hpc_instance-1';
  const instance = currentInstance.replace('hpc_instance', 'hpc_inst');
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  const suffix = String(Math.floor(Math.random() * 100)).padStart(2, '0');
  return `PM-${instance}-${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}-${suffix}`;
}

for (const [index, scenario] of validationCases.entries()) {
  const testCaseId = `TC_${String(index + 1).padStart(2, '0')}`;
  test(`${testCaseId}: ${scenario.group} / ${scenario.name}`, async ({ request }, testInfo) => {
    const url = AZP_14773_PROMOTION_ENDPOINTS.processS3FileUrl;
    const headers = {
      'A-Tid': createATid(),
      'Content-Type': 'application/json',
    };
    if (scenario.sellerId !== null) headers['Seller-Id'] = scenario.sellerId;

    const response = await request.post(url, {
      headers,
      ...(scenario.rawBody !== undefined
        ? { data: scenario.rawBody }
        : { data: scenario.body }),
    });
    const responseText = await response.text();
    let responseBody;
    try {
      responseBody = JSON.parse(responseText);
    } catch {
      responseBody = responseText;
    }
    setAssertionEndpoint(response, 'POST', {
      requestBody: scenario.rawBody !== undefined ? scenario.rawBody : scenario.body,
      responseBody,
    });

    const expectedText = [
      'HTTP 400',
      'Response keys: code, status, message, err_code, errors',
      'code is number; status is "fail"',
      `message is "${scenario.message}"`,
      ...(scenario.optionalFields ? ['err_code is empty; errors is null'] : []),
    ].join('\n');
    const actualText = typeof responseBody === 'object' && responseBody !== null
      ? [
        `HTTP ${response.status()}`,
        `code=${JSON.stringify(responseBody.code)}`,
        `status=${JSON.stringify(responseBody.status)}`,
        `message=${JSON.stringify(responseBody.message)}`,
        `err_code=${JSON.stringify(responseBody.err_code)}`,
        `errors=${JSON.stringify(responseBody.errors)}`,
      ].join('\n')
      : String(responseBody);
    await testInfo.attach('report-row', {
      contentType: 'application/json',
      body: Buffer.from(JSON.stringify({
        expectedText,
        actualText,
        requestBody: scenario.rawBody !== undefined ? scenario.rawBody : scenario.body,
        responseBody,
        httpStatus: response.status(),
      })),
    });

    expect(response.status(), 'HTTP status').toBe(400);
    expect(responseBody, 'Response schema').toHaveProperty('code');
    expect(responseBody, 'Response schema').toHaveProperty('status');
    expect(responseBody, 'Response schema').toHaveProperty('message');
    expect(responseBody, 'Response schema').toHaveProperty('err_code');
    expect(responseBody, 'Response schema').toHaveProperty('errors');
    expect(Object.keys(responseBody).sort(), 'Response keys')
      .toEqual(['code', 'err_code', 'errors', 'message', 'status']);
    expect(typeof responseBody.code, 'code type').toBe('number');
    expect(typeof responseBody.status, 'status type').toBe('string');
    expect(responseBody.status, 'Business status').toBe('fail');
    expect(responseBody.message, 'Validation error message').toBe(scenario.message);

    if (scenario.optionalFields) {
      expect(responseBody.err_code, 'err_code should be empty').toBe('');
      expect(responseBody.errors, 'errors should be null').toBeNull();
    }
  });
}
