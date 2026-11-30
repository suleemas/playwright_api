const { test } = require('@playwright/test');
const { expect, setAssertionEndpoint } = require('../../../../report/expect-report');
const {
  AZP_14773_PROMOTION_ENDPOINTS,
} = require('../../../../endpoints/promotion/AZP-14773_process_s3_file_Import_create_update/endpoints');
const endpointByPath = {
  '/promotion/process_s3_file': AZP_14773_PROMOTION_ENDPOINTS.processS3FileUrl,
  '/promotion/get_s3_job_status': AZP_14773_PROMOTION_ENDPOINTS.getS3JobStatusUrl,
  '/promotion/get_promos': AZP_14773_PROMOTION_ENDPOINTS.getPromosUrl,
  '/promotion/v2/get_promo_detail': AZP_14773_PROMOTION_ENDPOINTS.getPromoDetailUrl,
};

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

async function post(request, testInfo, records, path, sellerId, body, options = {}) {
  const url = endpointByPath[path];
  if (!url) throw new Error(`Unsupported AZP-14773 endpoint path: ${path}`);
  const response = await request.post(url, {
    headers: {
      'A-Tid': createATid(options.proxyATid),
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
  records.push({ path, sellerId, requestBody: body, httpStatus: response.status(), responseBody });
  return { response, body: responseBody };
}

function expectQueued(result) {
  expect(result.response.status(), 'process_s3_file HTTP status').toBe(200);
  expect(result.body.code, 'process_s3_file code').toBe('success');
  expect(result.body.data.function_name, 'queued function name').toBe('import_lotuss_promotion');
  expect(result.body.data.status, 'queued job status').toBe('IN QUEUE');
  expect(typeof result.body.data.job_code, 'job_code type').toBe('string');
  expect(result.body.data.job_code.length, 'job_code should not be empty').toBeGreaterThan(0);
  return result.body.data.job_code;
}

async function enqueueJob(request, testInfo, records, sellerId, filename) {
  const result = await post(request, testInfo, records, '/promotion/process_s3_file', sellerId, {
    function: 'import_lotuss_promotion',
    data: { filename },
  });
  const jobCode = expectQueued(result);
  // The Postman test script waits five seconds after queuing a job.
  await wait(5000);
  return jobCode;
}

async function expectJobStatus(request, testInfo, records, sellerId, jobCode, expected) {
  let result;
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    result = await post(request, testInfo, records, '/promotion/get_s3_job_status', sellerId, {
      job_code: jobCode,
    });
    console.log(`get_s3_job_status attempt ${attempt}/20: status=${result.body?.data?.status ?? 'unavailable'}`);
    if (!['IN QUEUE', 'PROCESSING'].includes(result.body?.data?.status) || attempt === 20) break;
    await wait(1000);
  }
  expect(result.response.status(), 'get_s3_job_status HTTP status').toBe(expected.httpStatus);
  expect(result.body.code, 'job status response code').toBe(expected.code);
  expect(result.body.data, 'job status data').toBeTruthy();
  expect(result.body.data.function_name, 'job function name').toBe('import_lotuss_promotion');
  expect(result.body.data.status, 'job final status').toBe(expected.status);
  if (expected.counts) {
    for (const [field, value] of Object.entries(expected.counts)) {
      expect(result.body.data[field], `job counter ${field}`).toBe(value);
    }
  }
  if (expected.noFailedRmsIds) {
    expect(result.body.data.failed_rms_id, 'failed_rms_id').toEqual([]);
  }
  if (expected.remarkMessage) {
    const remark = JSON.parse(result.body.data.remark);
    expect(remark.msg, 'job remark message').toBe(expected.remarkMessage);
  }
  return result.body.data;
}

async function expectPromotion(request, testInfo, records, sellerId, referenceId, template, priority) {
  const result = await post(request, testInfo, records, '/promotion/get_promos', sellerId, {
    filter: { reference_id: referenceId },
  }, { proxyATid: true });
  expect(result.body.code, 'get_promos code').toBe('success');
  expect(result.body.data.promotions.length, 'promotions should not be empty').toBeGreaterThan(0);
  const promotion = result.body.data.promotions.find((item) => (
    item.promotion_template === template
    && item.priority === priority
    && item.reference_id === referenceId
  ));
  expect(
    promotion,
    `promotion matching ${template}, priority ${priority}, reference_id ${referenceId}`,
  ).toBeTruthy();
  expect(promotion.promotion_template, 'promotion_template').toBe(template);
  expect(promotion.priority, 'promotion priority').toBe(priority);
  expect(promotion.reference_id, 'promotion reference_id').toBe(referenceId);
  expect(result.body.data.total_promotions, 'total_promotions').toBe(result.body.data.promotions.length);
  return promotion.promotion_id;
}

async function getPromotionDetail(request, testInfo, records, sellerId, promotionId) {
  // The Postman folder sends this request but defines no assertions for it.
  return post(request, testInfo, records, '/promotion/v2/get_promo_detail', sellerId, {
    promotion_ids: [promotionId],
  }, { proxyATid: true });
}

async function withReport(testInfo, expectedText, records, run) {
  try {
    await run();
  } finally {
    const actualText = records.map((record, index) => (
      `#${index + 1} POST ${record.path} (Seller-Id ${record.sellerId}) — HTTP ${record.httpStatus}\n`
      + JSON.stringify(record.responseBody, null, 2)
    )).join('\n\n');
    await testInfo.attach('report-row', {
      contentType: 'application/json',
      body: Buffer.from(JSON.stringify({
        expectedText,
        actualText,
        requestBody: records.map((record) => ({
          path: record.path,
          sellerId: record.sellerId,
          body: record.requestBody,
        })),
        responseBody: records.map((record) => ({
          path: record.path,
          httpStatus: record.httpStatus,
          body: record.responseBody,
        })),
        httpStatus: records.map((record) => record.httpStatus).join(', '),
      })),
    });
  }
}

test.describe('Promotion import_lotuss_promotion', () => {
  test('TC_01: File is missing from S3', async ({ request }, testInfo) => {
    test.setTimeout(90000);
    const records = [];
    await withReport(testInfo, 'Queue job, then expect HTTP 400 / FAIL; remark.msg = File not found on S3; processed/skipped = 0; failed_rms_id is empty.', records, async () => {
      const jobCode = await enqueueJob(request, testInfo, records, 92, 'test/import_lotuss_promotion_test.csv');
      await expectJobStatus(request, testInfo, records, 92, jobCode, {
        httpStatus: 400,
        code: 'fail',
        status: 'FAIL',
        counts: { total_row_processed: 0, total_row_skipped: 0 },
        noFailedRmsIds: true,
        remarkMessage: 'File not found on S3',
      });
    });
  });

  test('TC_02: Empty file completes with zero rows', async ({ request }, testInfo) => {
    test.setTimeout(90000);
    const records = [];
    await withReport(testInfo, 'Queue the empty CSV, then expect HTTP 200 / SUCCESS; processed/skipped = 0; failed_rms_id is empty.', records, async () => {
      const jobCode = await enqueueJob(request, testInfo, records, 92, 'test/promotions20260209194005_all_success_test_empty.csv');
      await expectJobStatus(request, testInfo, records, 92, jobCode, {
        httpStatus: 200,
        code: 'success',
        status: 'SUCCESS',
        counts: { total_row_processed: 0, total_row_skipped: 0 },
        noFailedRmsIds: true,
      });
    });
  });

  test('TC_03: Invalid or missing CSV columns fail import jobs', async ({ request }, testInfo) => {
    test.setTimeout(180000);
    const records = [];
    await withReport(testInfo, 'For required-column-missing, duplicate-column, and no-column CSVs: queue each job, then expect HTTP 400 / FAIL.', records, async () => {
      const files = [
        'test/promotions20260209194005_column_miss_required.csv',
        'test/promotions20260209194005_column_dup.csv',
        'test/promotions20260209194005_not_column.csv',
      ];
      for (const filename of files) {
        const jobCode = await enqueueJob(request, testInfo, records, 92, filename);
        await expectJobStatus(request, testInfo, records, 92, jobCode, {
          httpStatus: 400,
          code: 'fail',
          status: 'FAIL',
        });
      }
    });
  });

  test('TC_04: Valid GoFresh and Hyper files import promotions', async ({ request }, testInfo) => {
    test.setTimeout(300000);
    const records = [];
    await withReport(testInfo, 'Import GoFresh and Hyper CSVs; each job should finish SUCCESS with 7 processed, 0 skipped, and no failed RMS IDs. Verify listed promotion templates, priorities, and reference IDs, then send each Postman get_promo_detail request.', records, async () => {
      const sellerImports = [
        {
          sellerId: 92,
          filename: 'test/promotions20260209194005_all_success_gofresh.csv',
          promotions: [
            [10102944, 'BUY_X_GET_Y', 200],
            [10102998, 'SAME_PRODUCT_GET_SAME', 100],
            [10103283, 'SAME_PRODUCT_GET_DISCOUNT', 200],
          ],
        },
        {
          sellerId: 93,
          filename: 'test/promotions20260209194005_all_success_hyper.csv',
          promotions: [
            [10103283, 'BUY_X_GET_Y', 200],
            [10102996, 'SAME_PRODUCT_GET_SAME', 100],
            [10103282, 'SAME_PRODUCT_GET_DISCOUNT', 200],
          ],
        },
      ];

      for (const sellerImport of sellerImports) {
        const jobCode = await enqueueJob(
          request,
          testInfo,
          records,
          sellerImport.sellerId,
          sellerImport.filename,
        );
        await expectJobStatus(request, testInfo, records, sellerImport.sellerId, jobCode, {
          httpStatus: 200,
          code: 'success',
          status: 'SUCCESS',
          counts: { total_row_processed: 7, total_row_skipped: 0 },
          noFailedRmsIds: true,
        });

        for (const [referenceId, template, priority] of sellerImport.promotions) {
          const promotionId = await expectPromotion(
            request,
            testInfo,
            records,
            sellerImport.sellerId,
            referenceId,
            template,
            priority,
          );
          await getPromotionDetail(
            request,
            testInfo,
            records,
            sellerImport.sellerId,
            promotionId,
          );
        }
      }
    });
  });

  test('TC_05: Some rows are invalid but promotion data is still queryable', async ({ request }, testInfo) => {
    test.setTimeout(120000);
    const records = [];
    await withReport(testInfo, 'Import GoFresh partial-success CSV; expect job HTTP 400 / FAIL, then query reference_id 10102998 as SAME_PRODUCT_GET_SAME with priority 100.', records, async () => {
      const jobCode = await enqueueJob(request, testInfo, records, 92, 'test/promotions20260209194005_some_success_gofresh.csv');
      await expectJobStatus(request, testInfo, records, 92, jobCode, {
        httpStatus: 400,
        code: 'fail',
        status: 'FAIL',
      });
      const promotionId = await expectPromotion(
        request,
        testInfo,
        records,
        92,
        10102998,
        'SAME_PRODUCT_GET_SAME',
        100,
      );
      await getPromotionDetail(request, testInfo, records, 92, promotionId);
    });
  });

  test('TC_06: All invalid rows fail and create no matching promotions', async ({ request }, testInfo) => {
    test.setTimeout(120000);
    const records = [];
    await withReport(testInfo, 'Import all-invalid CSV for Seller 93; expect HTTP 400 / FAIL with 6 processed, 1 skipped, 5 RMS IDs failed; query reference_id 10102995 and expect an empty result.', records, async () => {
      const jobCode = await enqueueJob(request, testInfo, records, 93, 'test/promotions20260209194005_all_invalid.csv');
      await expectJobStatus(request, testInfo, records, 93, jobCode, {
        httpStatus: 400,
        code: 'fail',
        status: 'FAIL',
        counts: { total_row_processed: 6, total_row_skipped: 1, total_rms_id_failed: 5 },
      });
      const result = await post(request, testInfo, records, '/promotion/get_promos', 93, {
        filter: { reference_id: 1010299599 },
      }, { proxyATid: true });
      expect(result.response.status(), 'get_promos HTTP status').toBe(200);
      expect(result.body.code, 'get_promos code').toBe('success');
      expect(result.body.data.promotions, 'promotions').toEqual([]);
      expect(result.body.data.total_promotions, 'total_promotions').toBe(0);
      expect(result.body.data.limit, 'limit').toBe(0);
      expect(result.body.data.offset, 'offset').toBeGreaterThanOrEqual(0);
    });
  });

  test('TC_07: Repeated filename request while the first job is processing', async ({}, testInfo) => {
    await testInfo.attach('report-row', {
      contentType: 'application/json',
      body: Buffer.from(JSON.stringify({
        expectedText: 'ส่ง request ใหม่ที่มี filename เดียวกับที่มี job สถานะ processing',
        actualText: 'ข้ามการส่ง request ตามการตั้งค่า test.skip',
        requestBody: {
          function: 'import_lotuss_promotion',
          data: { filename: 'test/promotions20260209194005_all_success_gofresh.csv' },
        },
        responseBody: null,
        httpStatus: 'Skipped',
      })),
    });
    test.skip(true, 'เคสนี้ถูก skip ตามที่ร้องขอ');
  });
});
