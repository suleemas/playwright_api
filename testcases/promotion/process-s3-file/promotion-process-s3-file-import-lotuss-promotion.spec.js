const { test } = require('@playwright/test');
const apiClient = require('../../../commons/promotion/process-s3-file/api-client');
const common = require('../../../commons/promotion/process-s3-file/assertions');
const importAssert = require('../../../commons/promotion/process-s3-file/import-lotuss-promotion-assertions');
const { processBody, queueJob, finishJob, waitForJobToFinish } = require('../../../commons/promotion/process-s3-file/job-flow');
const { resolveForEnv } = require('../../../dataset/promotion/process-s3-file/common');
const {
  FUNCTION_NAME,
  VALIDATION_CASES,
  FILE_LEVEL_CASES,
  IMPORT_CASES,
  DUPLICATE_JOB_CASE,
} = require('../../../dataset/promotion/process-s3-file/import-lotuss-promotion');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

// Jira AZP-14773 -- import_lotuss_promotion via POST /promotion/process_s3_file.
// Flow per TC (from the QA sheet):
//   1. process_s3_file -> job accepted ("IN QUEUE") with a job_code
//   2. get_s3_job_status -> the job's real result (polled, see job-flow.js)
//   3. (TC_08-10) get_promos by reference_id -> v2/get_promo_detail
test.describe('Promotion process_s3_file: import_lotuss_promotion (AZP-14773)', () => {
  // TC_01-TC_04 -- request validation, answered synchronously.
  VALIDATION_CASES.forEach((tc) => {
    taggedTest(['smoke', 'regression'])(`${tc.id}: ${tc.title}`, async ({ request }) => {
      const { response, responseBody } = await apiClient.processS3File(request, tc.sellerId, tc.body);
      common.expectSimpleError(response, responseBody, tc.expectedMsg, `${tc.id} process_s3_file`);
    });
  });

  // TC_05-TC_07 -- whole-file outcomes (not found / header only / bad columns).
  FILE_LEVEL_CASES.forEach((tc) => {
    taggedTest(['regression'])(`${tc.id}: ${tc.title}`, async ({ request }) => {
      test.setTimeout(120000);
      const label = tc.id;
      const filename = resolveForEnv(tc.filename);
      const jobCode = await queueJob(request, {
        sellerId: tc.sellerId,
        body: processBody(FUNCTION_NAME, { filename }),
        label,
        expectQueued: (body, step) => importAssert.expectImportQueued(body, { sellerId: tc.sellerId, filename }, step),
      });
      const { response, responseBody } = await finishJob(request, { sellerId: tc.sellerId, jobCode, label });
      importAssert.expectImportFileLevel(
        response,
        responseBody,
        { ...tc.expectedJob, sellerId: tc.sellerId, filename, jobCode },
        `${label} get_s3_job_status`,
      );
    });
  });

  // TC_08-TC_10 -- real imports, then verify the promotions themselves.
  IMPORT_CASES.forEach((tc) => {
    taggedTest(['regression'])(`${tc.id}: ${tc.title}`, async ({ request }) => {
      test.setTimeout(240000);
      const label = tc.id;
      const filename = resolveForEnv(tc.filename);
      const jobCode = await queueJob(request, {
        sellerId: tc.sellerId,
        body: processBody(FUNCTION_NAME, { filename }),
        label,
        expectQueued: (body, step) => importAssert.expectImportQueued(body, { sellerId: tc.sellerId, filename }, step),
      });
      const { response, responseBody } = await finishJob(request, { sellerId: tc.sellerId, jobCode, label });
      importAssert.expectImportOutcome(
        response,
        responseBody,
        { sellerId: tc.sellerId, filename, jobCode, outcome: tc.outcome },
        `${label} get_s3_job_status`,
      );

      if (tc.outcome === 'ALL_FAIL') {
        const absentReferenceIds = resolveForEnv(tc.absentReferenceIds) || [];
        if (absentReferenceIds.length === 0) {
          test.info().annotations.push({
            type: 'note',
            description: `${label}: get_promos "not shown" check skipped -- no absentReferenceIds configured `
              + '(see dataset/promotion/process-s3-file/import-lotuss-promotion.js for why failed_rms_id is not used)',
          });
        }
        for (const referenceId of absentReferenceIds) {
          // eslint-disable-next-line no-await-in-loop
          await test.step(`get_promos reference_id ${referenceId} (should be empty)`, async () => {
            const res = await apiClient.getPromos(request, tc.sellerId, { filter: { reference_id: referenceId } });
            common.expectNoPromotions(res.response, res.responseBody, { what: `reference_id ${referenceId}` }, `${label} get_promos(${referenceId})`);
          });
        }
        return;
      }

      const referenceIds = resolveForEnv(tc.referenceIds) || [];
      if (referenceIds.length === 0) {
        throw new Error(
          `${label}: no referenceIds configured for env "${process.env.env || 'dev'}" -- add rms_ids of VALID rows `
            + 'in this CSV to dataset/promotion/process-s3-file/import-lotuss-promotion.js',
        );
      }
      // An rms_id we expect to be imported must not be one the job failed --
      // if it is, the dataset config (not the API) is what's wrong.
      const failedRmsIds = responseBody.data.failed_rms_id || [];
      const wronglyConfigured = referenceIds.filter((id) => failedRmsIds.includes(id));
      if (wronglyConfigured.length > 0) {
        throw new Error(
          `${label}: referenceIds [${wronglyConfigured.join(', ')}] were FAILED by this job `
            + `(failed_rms_id: [${failedRmsIds.join(', ')}]) -- pick rms_ids of VALID rows in the CSV`,
        );
      }

      const promotionIds = [];
      for (const referenceId of referenceIds) {
        // eslint-disable-next-line no-await-in-loop
        await test.step(`get_promos reference_id ${referenceId}`, async () => {
          const res = await apiClient.getPromos(request, tc.sellerId, { filter: { reference_id: referenceId } });
          promotionIds.push(...common.expectPromotionsFound(res.response, res.responseBody, {
            sellerId: tc.sellerId,
            match: { reference_id: referenceId },
            hint: 'check that this rms_id is really a valid row of the CSV on S3 for this env -- dataset referenceIds',
          }, `${label} get_promos(${referenceId})`));
        });
      }

      await test.step(`v2/get_promo_detail [${promotionIds.join(', ')}]`, async () => {
        const res = await apiClient.getPromoDetail(request, tc.sellerId, promotionIds);
        const step = `${label} get_promo_detail`;
        const promos = common.expectPromoDetailsReturned(res.response, res.responseBody, { sellerId: tc.sellerId, promotionIds }, step);
        importAssert.expectImportedPromotionDetails(promos, { referenceIds }, step);
      });
    });
  });

  // TC_11 -- send the same filename again while its first job is still
  // running: the second request must be refused. Relies on the first job
  // still being IN QUEUE/PROCESSING when the second request lands (it is
  // sent immediately; jobs took ~2s on DEV).
  taggedTest(['regression'])(`${DUPLICATE_JOB_CASE.id}: ${DUPLICATE_JOB_CASE.title}`, async ({ request }) => {
    test.setTimeout(120000);
    const tc = DUPLICATE_JOB_CASE;
    const label = tc.id;
    const filename = resolveForEnv(tc.filename);
    const body = processBody(FUNCTION_NAME, { filename });

    const jobCode = await queueJob(request, {
      sellerId: tc.sellerId,
      body,
      label,
      expectQueued: (resBody, step) => importAssert.expectImportQueued(resBody, { sellerId: tc.sellerId, filename }, step),
    });

    await test.step('process_s3_file again (same filename, first job still running)', async () => {
      const { response, responseBody } = await apiClient.processS3File(request, tc.sellerId, body);
      common.expectSimpleError(response, responseBody, tc.expectedMsg(filename), `${label} process_s3_file (duplicate)`);
    });

    // Let the first job finish so it can't interfere with other TCs using
    // the same file.
    await waitForJobToFinish(request, tc.sellerId, jobCode, label);
  });
});
