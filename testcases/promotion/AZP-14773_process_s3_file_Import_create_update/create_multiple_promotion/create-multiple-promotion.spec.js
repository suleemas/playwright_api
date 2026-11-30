const { test } = require('@playwright/test');
const { expect, setAssertionEndpoint } = require('../../../../report/expect-report');
const fs = require('fs');
const path = require('path');
const {
  AZP_14773_PROMOTION_ENDPOINTS,
} = require('../../../../endpoints/promotion/AZP-14773_process_s3_file_Import_create_update/endpoints');

const pad = (value) => String(value).padStart(2, '0');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function createATid(useProxyInstance = false) {
  const now = new Date();
  const timestamp = `${pad(now.getMonth() + 1)}${pad(now.getDate())}`
    + `-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const suffix = String(Math.floor(Math.random() * 100)).padStart(2, '0');
  const instance = useProxyInstance
    ? 'hpcproxy'
    : (process.env.HPC_CURRENT_INSTANCE || 'hpc_instance-1')
      .replace('hpc_instance', 'hpc_inst');
  return `PM-${instance}-${timestamp}-${suffix}`;
}

async function post(request, records, endpointUrl, sellerId, body, useProxyInstance = false) {
  const response = await request.post(endpointUrl, {
    headers: {
      'A-Tid': createATid(useProxyInstance),
      'Seller-Id': String(sellerId),
      'Content-Type': 'application/json',
    },
    data: body,
  });
  const responseText = await response.text();
  let responseBody;
  try {
    responseBody = JSON.parse(responseText);
  } catch {
    responseBody = responseText;
  }
  setAssertionEndpoint(response, 'POST', { requestBody: body, responseBody });
  records.push({
    url: endpointUrl,
    sellerId,
    requestBody: body,
    httpStatus: response.status(),
    responseBody,
  });
  return { response, body: responseBody };
}

async function withReport(testInfo, expectedText, records, run) {
  try {
    await run();
  } finally {
    await testInfo.attach('report-row', {
      contentType: 'application/json',
      body: Buffer.from(JSON.stringify({
        expectedText,
        actualText: records.map((record, index) => (
          `#${index + 1} POST ${record.url} (Seller-Id ${record.sellerId}) — HTTP ${record.httpStatus}\n`
          + JSON.stringify(record.responseBody, null, 2)
        )).join('\n\n'),
        requestBody: records.map((record) => ({
          url: record.url,
          sellerId: record.sellerId,
          body: record.requestBody,
        })),
        responseBody: records.map((record) => ({
          url: record.url,
          httpStatus: record.httpStatus,
          body: record.responseBody,
        })),
        httpStatus: records.map((record) => record.httpStatus).join(', '),
      })),
    });
  }
}

function expectProcessQueued(result) {
  expect(result.response.status(), 'process_s3_file HTTP status').toBe(200);
  expect(result.body.code, 'process_s3_file code').toBe('success');
  expect(result.body.data.function_name, 'queued function name').toBe('create_multiple_promotion');
  expect(result.body.data.status, 'queued status').toBe('IN QUEUE');
  expect(typeof result.body.data.job_code, 'job_code type').toBe('string');
  expect(result.body.data.job_code.length, 'job_code should not be empty').toBeGreaterThan(0);
  return result.body.data.job_code;
}

async function enqueue(request, records, sellerId, filename, eventName) {
  const body = {
    function: 'create_multiple_promotion',
    data: { filename, ...(eventName ? { event_name: eventName } : {}) },
  };
  const result = await post(
    request,
    records,
    AZP_14773_PROMOTION_ENDPOINTS.processS3FileUrl,
    sellerId,
    body,
  );
  return { jobCode: expectProcessQueued(result), result };
}

async function expectJobStatus(request, records, sellerId, jobCode, expected) {
  let result;
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    result = await post(
      request,
      records,
      AZP_14773_PROMOTION_ENDPOINTS.getS3JobStatusUrl,
      sellerId,
      { job_code: jobCode },
    );
    console.log(`get_s3_job_status attempt ${attempt}/20: status=${result.body?.data?.status ?? 'unavailable'}`);
    if (!['IN QUEUE', 'PROCESSING'].includes(result.body?.data?.status) || attempt === 20) break;
    await wait(1000);
  }
  expect(result.response.status(), 'get_s3_job_status HTTP status').toBe(expected.httpStatus);
  expect(result.body.code, 'get_s3_job_status code').toBe(expected.code);
  expect(result.body.data, 'job result data').toBeTruthy();
  expect(result.body.data.function_name, 'job function name').toBe('create_multiple_promotion');
  expect(result.body.data.status, 'job status').toBe(expected.status);
  for (const [field, value] of Object.entries(expected.counts || {})) {
    expect(result.body.data[field], `job count ${field}`).toBe(value);
  }
  if (expected.eventName !== undefined) {
    expect(result.body.data.event_name, 'event_name').toBe(expected.eventName);
  }
  return result.body.data;
}

function extractPromotionIds(jobData) {
  const promotionIds = [];
  const seen = new Set();
  const add = (value) => {
    if (Array.isArray(value)) {
      value.forEach(add);
      return;
    }
    if (value && typeof value === 'object') {
      if (value.promotion_id !== undefined) add(value.promotion_id);
      return;
    }
    if (value === undefined || value === null || value === '') return;
    const id = Number(value);
    if (Number.isFinite(id) && !seen.has(id)) {
      seen.add(id);
      promotionIds.push(id);
    }
  };
  const visit = (value) => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (/^promotion_ids?(_\d+)?$/i.test(key)) add(child);
      else visit(child);
    }
  };
  visit(jobData);
  return promotionIds;
}

function savePromotionIdData(jobData, sellerId, testInfo) {
  const promotionIds = extractPromotionIds(jobData);
  const expectedCount = Number(jobData.total_success);
  if (promotionIds.length < expectedCount) {
    throw new Error(
      `get_s3_job_status returned ${promotionIds.length} promotion_id value(s), `
      + `but total_success is ${expectedCount}`,
    );
  }

  const variables = Object.fromEntries(promotionIds.map((id, index) => [
    `hpc_promotion_id_${index + 1}`,
    id,
  ]));
  const runId = process.env.PLAYWRIGHT_RUN_ID || 'local';
  const dataDir = path.join(
    process.cwd(),
    'test-results',
    runId,
    'AZP-14773-create-multiple-promotion-data',
  );
  const testSlug = testInfo.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const filePath = path.join(dataDir, `${testSlug}-seller-${sellerId}.json`);
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify({ seller_id: sellerId, ...variables }, null, 2)}\n`);
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function promotionIdsFromData(data) {
  return Object.keys(data)
    .filter((key) => /^hpc_promotion_id_\d+$/.test(key))
    .sort((left, right) => Number(left.split('_').pop()) - Number(right.split('_').pop()))
    .map((key) => data[key]);
}

async function expectImportedPromotions(request, records, sellerId, promotionIdData) {
  const promotionIds = promotionIdsFromData(promotionIdData);
  expect(promotionIds.length, 'stored promotion IDs').toBeGreaterThan(0);
  const getPromos = await post(
    request,
    records,
    AZP_14773_PROMOTION_ENDPOINTS.getPromosUrl,
    sellerId,
    { filter: { promotion_id: promotionIdData.hpc_promotion_id_1 } },
    true,
  );
  expect(getPromos.body.code, 'get_promos code').toBe('success');
  expect(getPromos.body.data.promotions.length, 'matching promotions').toBeGreaterThan(0);
  expect(getPromos.body.data.promotions[0].promotion_template, 'promotion template')
    .toBe('TOTAL_BILL_GET_DISCOUNT');
  expect(getPromos.body.data.promotions[0].priority, 'promotion priority').toBe(900);
  expect(getPromos.body.data.total_promotions, 'total_promotions')
    .toBe(getPromos.body.data.promotions.length);

  const detail = await post(
    request,
    records,
    AZP_14773_PROMOTION_ENDPOINTS.getPromoDetailUrl,
    sellerId,
    { promotion_ids: promotionIds },
    true,
  );
  const actualPromos = detail.body.data.promotions;
  expect(actualPromos, 'promotion detail results').toHaveLength(4);

  const expectedMasterList = [
    { name: 'ECI-test-online-coupon', template: 'TOTAL_BILL_GET_DISCOUNT', discount: 9 },
    { name: 'ส่วนลด 200 บาท', template: 'BUY_X_GET_DISCOUNT', discount: 200 },
    { name: 'Min purchased 1299 THB discount 80 THB', template: 'TOTAL_BILL_GET_DISCOUNT', discount: 80 },
  ];
  for (const expected of expectedMasterList) {
    const found = actualPromos.find((item) => (
      item.promotion.promotion_name === expected.name
      && item.promotion.promotion_template === expected.template
    ));
    expect(found, `Promotion ${expected.name} should exist`).toBeTruthy();
    const value = found.promotion.value[0];
    const discount = value.bill_discount || value.product_discount;
    expect(discount, `Promotion ${expected.name} discount`).toBe(expected.discount);
    expect(found.promotion.seller_id, `Promotion ${expected.name} seller`).toBe(sellerId);
    expect(found.promotion.is_active, `Promotion ${expected.name} is_active`).toBe(1);
  }
}

test.describe('Promotion create_multiple_promotion', () => {
  test('TC_01: S3 file cannot be read', async ({ request }, testInfo) => {
    test.setTimeout(60000);
    const records = [];
    await withReport(testInfo, 'Expect HTTP 400, code 400, status fail, message Error Reading from S3, err_code empty, and errors null.', records, async () => {
      const result = await post(
        request,
        records,
        AZP_14773_PROMOTION_ENDPOINTS.processS3FileUrl,
        93,
        { function: 'create_multiple_promotion', data: { filename: 'test/create_multiple_promotion_test.json' } },
      );
      expect(result.response.status(), 'HTTP status').toBe(400);
      expect(result.body.code, 'error code').toBe(400);
      expect(result.body.status, 'status').toBe('fail');
      expect(result.body.message, 'message').toBe('Error Reading from S3');
      expect(result.body.err_code, 'err_code').toBe('');
      expect(result.body.errors, 'errors').toBeNull();
    });
  });

  test('TC_02: Empty or missing promotions array is rejected', async ({ request }, testInfo) => {
    test.setTimeout(90000);
    const records = [];
    await withReport(testInfo, 'Both JSON files should return HTTP 400, code 400, status fail, message Promotions key is not an array, err_code empty, and errors null.', records, async () => {
      for (const filename of [
        'test/create_multiple_promotion_no_data.json',
        'test/create_multiple_promotion_no_promotions_array.json',
      ]) {
        const result = await post(
          request,
          records,
          AZP_14773_PROMOTION_ENDPOINTS.processS3FileUrl,
          93,
          { function: 'create_multiple_promotion', data: { filename } },
        );
        expect(result.response.status(), `${filename} HTTP status`).toBe(400);
        expect(result.body.code, `${filename} code`).toBe(400);
        expect(result.body.status, `${filename} status`).toBe('fail');
        expect(result.body.message, `${filename} message`).toBe('Promotions key is not an array');
        expect(result.body.err_code, `${filename} err_code`).toBe('');
        expect(result.body.errors, `${filename} errors`).toBeNull();
      }
    });
  });

  test('TC_03: Valid GoFresh and Hyper files create promotions', async ({ request }, testInfo) => {
    test.setTimeout(300000);
    const records = [];
    await withReport(testInfo, 'GoFresh and Hyper import jobs should each complete successfully with 4 imported, 4 successful, 0 failed, and the matching event_name. Verify created promotions and details for each seller.', records, async () => {
      for (const [sellerId, filename, eventName, waitMs] of [
        [92, 'test/create_multiple_promotion_gofresh.json', 'test_event_gofresh', 9000],
        [93, 'test/create_multiple_promotion_hyper.json', 'test_event_hyper', 9000],
      ]) {
        const { jobCode } = await enqueue(request, records, sellerId, filename, eventName);
        await wait(waitMs);
        const jobData = await expectJobStatus(request, records, sellerId, jobCode, {
          httpStatus: 200,
          code: 'success',
          status: 'SUCCESS',
          counts: { total_import: 4, total_success: 4, total_failed: 0 },
          eventName,
        });
        const promotionIdData = savePromotionIdData(jobData, sellerId, testInfo);
        await expectImportedPromotions(request, records, sellerId, promotionIdData);
      }
    });
  });

  test('TC_04: Some promotion rows fail while valid rows are created', async ({ request }, testInfo) => {
    test.setTimeout(180000);
    const records = [];
    await withReport(testInfo, 'The job should return HTTP 400 / FAIL with 8 imported, 4 successful, and 4 failed; verify promotion lookup and details for Seller 93.', records, async () => {
      const { jobCode } = await enqueue(
        request,
        records,
        93,
        'test/create_multiple_promotion_some_data_invalid.json',
      );
      await wait(9000);
      const jobData = await expectJobStatus(request, records, 93, jobCode, {
        httpStatus: 400,
        code: 'fail',
        status: 'FAIL',
        counts: { total_import: 8, total_success: 4, total_failed: 4 },
      });
      const promotionIdData = savePromotionIdData(jobData, 93, testInfo);
      await expectImportedPromotions(request, records, 93, promotionIdData);
    });
  });

  test('TC_05: All imported rows fail', async ({ request }, testInfo) => {
    test.setTimeout(90000);
    const records = [];
    await withReport(testInfo, 'The job should return HTTP 400 / FAIL with 4 imported, 0 successful, and 4 failed.', records, async () => {
      const { jobCode } = await enqueue(
        request,
        records,
        92,
        'test/create_multiple_promotion_all_not_valid.json',
      );
      await wait(5000);
      await expectJobStatus(request, records, 92, jobCode, {
        httpStatus: 400,
        code: 'fail',
        status: 'FAIL',
        counts: { total_import: 4, total_success: 0, total_failed: 4 },
      });
    });
  });
});
