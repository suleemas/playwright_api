const { test } = require('@playwright/test');
const apiClient = require('../../../commons/promotion/process-s3-file/api-client');
const common = require('../../../commons/promotion/process-s3-file/assertions');
const multiple = require('../../../commons/promotion/process-s3-file/multiple-promotion-assertions');
const { processBody, queueJob, finishJob } = require('../../../commons/promotion/process-s3-file/job-flow');
const { verifyPromotionsById } = require('../../../commons/promotion/process-s3-file/promotion-lookup');
const { deactivatePromotions } = require('../../../commons/promotion/process-s3-file/cleanup');
const { resolveForEnv } = require('../../../dataset/promotion/process-s3-file/common');
const {
  FUNCTION_NAME,
  VALIDATION_CASES,
  IMPORT_CASES,
} = require('../../../dataset/promotion/process-s3-file/create-multiple-promotion');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

// Jira AZP-14773 -- create_multiple_promotion via POST
// /promotion/process_s3_file. Flow per TC (from the QA sheet):
//   1. process_s3_file -> job accepted ("IN QUEUE") with a job_code
//   2. get_s3_job_status -> result; data[] lists every promotion_id created
//   3. get_promos (each created promotion_id) -> v2/get_promo_detail
//   4. (not in the sheet) deactivate everything this run created
test.describe('Promotion process_s3_file: create_multiple_promotion (AZP-14773)', () => {
  // TC_01-TC_04 -- refused synchronously by process_s3_file.
  VALIDATION_CASES.forEach((tc) => {
    taggedTest(['smoke', 'regression'])(`${tc.id}: ${tc.title}`, async ({ request }) => {
      const { response, responseBody } = await apiClient.processS3File(request, tc.sellerId, tc.body);
      common.expectSimpleError(response, responseBody, tc.expectedMsg, `${tc.id} process_s3_file`);
    });
  });

  // TC_05-TC_07 -- real imports.
  IMPORT_CASES.forEach((tc) => {
    taggedTest(['regression'])(`${tc.id}: ${tc.title}`, async ({ request }) => {
      test.setTimeout(240000);
      const label = tc.id;
      const filename = resolveForEnv(tc.filename);
      const data = tc.eventName ? { filename, event_name: tc.eventName } : { filename };
      const ctx = { functionName: FUNCTION_NAME, sellerId: tc.sellerId, filename, eventName: tc.eventName };

      // Whatever gets created must be deactivated even if a later check
      // fails, so the test body's error is held until cleanup has run.
      let createdIds = [];
      let testError;
      try {
        const jobCode = await queueJob(request, {
          sellerId: tc.sellerId,
          body: processBody(FUNCTION_NAME, data),
          label,
          expectQueued: (body, step) => multiple.expectMultipleQueued(body, ctx, step),
        });
        const { response, responseBody } = await finishJob(request, { sellerId: tc.sellerId, jobCode, label });
        // Capture created ids BEFORE asserting, so cleanup still knows them
        // if the counters turn out wrong.
        createdIds = ((responseBody.data && responseBody.data.data) || [])
          .map((entry) => entry.promotion_id)
          .filter((id) => id !== common.UNSET_UINT32);
        multiple.expectMultipleOutcome(response, responseBody, { ...ctx, jobCode, outcome: tc.outcome }, `${label} get_s3_job_status`);

        if (createdIds.length > 0) {
          await verifyPromotionsById(request, { sellerId: tc.sellerId, promotionIds: createdIds, label });
        }
      } catch (err) {
        testError = err;
      }

      const cleanupProblems = await test.step(
        `cleanup: deactivate created promotions [${createdIds.join(', ')}]`,
        () => deactivatePromotions(request, tc.sellerId, createdIds, label),
      );
      if (testError) throw testError;
      if (cleanupProblems.length > 0) {
        throw new Error(`${label}: cleanup could not deactivate every created promotion:\n  ${cleanupProblems.join('\n  ')}`);
      }
    });
  });
});
