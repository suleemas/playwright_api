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

async function post(request, records, url, sellerId, body, useProxyInstance = false) {
  const response = await request.post(url, {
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
  records.push({ url, sellerId, requestBody: body, httpStatus: response.status(), responseBody });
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
  expect(result.body.data.function_name, 'queued function name').toBe('update_multiple_promotion');
  expect(result.body.data.status, 'queued status').toBe('IN QUEUE');
  expect(typeof result.body.data.job_code, 'job_code type').toBe('string');
  expect(result.body.data.job_code.length, 'job_code should not be empty').toBeGreaterThan(0);
  return result.body.data.job_code;
}

async function enqueue(request, records, sellerId, filename, eventName) {
  const result = await post(
    request,
    records,
    AZP_14773_PROMOTION_ENDPOINTS.processS3FileUrl,
    sellerId,
    {
      function: 'update_multiple_promotion',
      data: { filename, ...(eventName ? { event_name: eventName } : {}) },
    },
  );
  return expectProcessQueued(result);
}

async function getJobStatus(request, records, sellerId, jobCode, expected) {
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
  expect(result.body.code, 'job status response code').toBe(expected.code);
  expect(result.body.data, 'job status data').toBeTruthy();
  expect(result.body.data.function_name, 'job function name').toBe('update_multiple_promotion');
  expect(result.body.data.status, 'job status').toBe(expected.status);
  for (const [field, value] of Object.entries(expected.counts || {})) {
    expect(result.body.data[field], `job counter ${field}`).toBe(value);
  }
  if (expected.eventName !== undefined) {
    expect(result.body.data.event_name, 'event_name').toBe(expected.eventName);
  }
  return result.body.data;
}

function extractPromotionIds(jobData) {
  const ids = [];
  const seen = new Set();
  const add = (value) => {
    if (Array.isArray(value)) return value.forEach(add);
    if (value && typeof value === 'object') {
      if (value.promotion_id !== undefined) add(value.promotion_id);
      return;
    }
    if (value === undefined || value === null || value === '') return;
    const id = Number(value);
    if (Number.isFinite(id) && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  };
  const visit = (value) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (/^promotion_ids?(_\d+)?$/i.test(key)) add(child);
      else visit(child);
    }
  };
  visit(jobData);
  return ids;
}

function savePromotionIdData(jobData, sellerId, testInfo) {
  const ids = extractPromotionIds(jobData);
  const expectedCount = Number(jobData.total_success_update);
  if (ids.length < expectedCount) {
    throw new Error(
      `get_s3_job_status returned ${ids.length} promotion_id value(s), `
      + `but total_success_update is ${expectedCount}`,
    );
  }
  const variables = Object.fromEntries(ids.map((id, index) => [
    `hpc_promotion_id_${index + 1}`,
    id,
  ]));
  const runId = process.env.PLAYWRIGHT_RUN_ID || 'local';
  const dataDir = path.join(
    process.cwd(),
    'test-results',
    runId,
    'AZP-14773-update-multiple-promotion-data',
  );
  const testSlug = testInfo.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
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

async function verifyPromotions(request, records, sellerId, jobData, testInfo, expectedLength = 4) {
  const dataFile = savePromotionIdData(jobData, sellerId, testInfo);
  const promotionIds = promotionIdsFromData(dataFile);
  expect(promotionIds.length, 'stored promotion IDs').toBeGreaterThan(0);

  const getPromos = await post(
    request,
    records,
    AZP_14773_PROMOTION_ENDPOINTS.getPromosUrl,
    sellerId,
    { filter: { promotion_id: dataFile.hpc_promotion_id_1 } },
    true,
  );
  expect(getPromos.body.code, 'get_promos code').toBe('success');
  expect(getPromos.body.data.promotions.length, 'promotions should not be empty').toBeGreaterThan(0);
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
  expect(actualPromos, 'promotion detail results').toHaveLength(expectedLength);
  const expectedMasterList = expectedLength === 1
    ? [{ name: 'Min purchased 1299 THB discount 80 THB', template: 'TOTAL_BILL_GET_DISCOUNT', discount: 80 }]
    : [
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

test.describe('Promotion update_multiple_promotion', () => {
  test('TC_01: Valid GoFresh and Hyper files update promotions', async ({ request }, testInfo) => {
    test.setTimeout(300000);
    const records = [];
    await withReport(testInfo, 'GoFresh and Hyper update jobs should each finish SUCCESS with 4 updates, 4 successful, 0 failed, and matching event_name. Verify promotion data and details for each seller.', records, async () => {
      for (const [sellerId, filename, eventName] of [
        [92, 'test/update_multiple_promotion_gofresh.json', 'test_event_gofresh'],
        [93, 'test/update_multiple_promotion_hyper.json', 'test_event_hyper'],
      ]) {
        const jobCode = await enqueue(request, records, sellerId, filename, eventName);
        await wait(9000);
        const jobData = await getJobStatus(request, records, sellerId, jobCode, {
          httpStatus: 200,
          code: 'success',
          status: 'SUCCESS',
          counts: { total_update: 4, total_success_update: 4, total_failed_update: 0 },
          eventName,
        });
        await verifyPromotions(request, records, sellerId, jobData, testInfo);
      }
    });
  });

  test('TC_02: Some promotion updates fail while one promotion updates', async ({ request }, testInfo) => {
    test.setTimeout(180000);
    const records = [];
    await withReport(testInfo, 'Expect HTTP 400 / FAIL with 6 updates, 1 successful, and 5 failed; verify the updated promotion via get_promos and get_promo_detail.', records, async () => {
      const jobCode = await enqueue(
        request,
        records,
        93,
        'test/update_multiple_promotion_some_data_invalid.json',
      );
      await wait(9000);
      const jobData = await getJobStatus(request, records, 93, jobCode, {
        httpStatus: 400,
        code: 'fail',
        status: 'FAIL',
        counts: { total_update: 6, total_success_update: 1, total_failed_update: 5 },
      });
      await verifyPromotions(request, records, 93, jobData, testInfo, 1);
    });
  });

  test('TC_03: All promotion updates fail', async ({ request }, testInfo) => {
    test.setTimeout(90000);
    const records = [];
    await withReport(testInfo, 'Expect HTTP 400 / FAIL with 5 updates, 0 successful, and 5 failed.', records, async () => {
      const jobCode = await enqueue(
        request,
        records,
        93,
        'test/update_multiple_promotion_all_not_valid.json',
      );
      await wait(9000);
      await getJobStatus(request, records, 93, jobCode, {
        httpStatus: 400,
        code: 'fail',
        status: 'FAIL',
        counts: { total_update: 5, total_success_update: 0, total_failed_update: 5 },
      });
    });
  });
});
