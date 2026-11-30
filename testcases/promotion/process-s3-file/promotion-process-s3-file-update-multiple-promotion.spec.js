const { test } = require('@playwright/test');
const multiple = require('../../../commons/promotion/process-s3-file/multiple-promotion-assertions');
const { processBody, queueJob, finishJob } = require('../../../commons/promotion/process-s3-file/job-flow');
const { verifyPromotionsById } = require('../../../commons/promotion/process-s3-file/promotion-lookup');
const { resolveForEnv } = require('../../../dataset/promotion/process-s3-file/common');
const {
  FUNCTION_NAME,
  IMPORT_CASES,
} = require('../../../dataset/promotion/process-s3-file/update-multiple-promotion');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

// Jira AZP-14773 -- update_multiple_promotion via POST
// /promotion/process_s3_file. Flow per TC (from the QA sheet):
//   1. process_s3_file -> job accepted ("IN QUEUE") with a job_code
//   2. get_s3_job_status -> result; data[] lists every promotion_id updated
//   3. get_promos (each updated promotion_id) -> v2/get_promo_detail
// The JSON files on S3 hold fixed promotion_ids that exist on DEV only
// (see the dataset file's header).
test.describe('Promotion process_s3_file: update_multiple_promotion (AZP-14773)', () => {
  IMPORT_CASES.forEach((tc) => {
    taggedTest(['regression'])(`${tc.id}: ${tc.title}`, async ({ request }) => {
      test.setTimeout(240000);
      const label = tc.id;
      const filename = resolveForEnv(tc.filename);
      const data = tc.eventName ? { filename, event_name: tc.eventName } : { filename };
      const ctx = { functionName: FUNCTION_NAME, sellerId: tc.sellerId, filename, eventName: tc.eventName };

      const jobCode = await queueJob(request, {
        sellerId: tc.sellerId,
        body: processBody(FUNCTION_NAME, data),
        label,
        expectQueued: (body, step) => multiple.expectMultipleQueued(body, ctx, step),
      });
      const { response, responseBody } = await finishJob(request, { sellerId: tc.sellerId, jobCode, label });
      const updatedIds = multiple.expectMultipleOutcome(
        response,
        responseBody,
        { ...ctx, jobCode, outcome: tc.outcome },
        `${label} get_s3_job_status`,
      );

      if (updatedIds.length > 0) {
        await verifyPromotionsById(request, { sellerId: tc.sellerId, promotionIds: updatedIds, label });
      }
    });
  });
});
