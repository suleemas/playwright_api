const { test } = require('@playwright/test');
const { expect } = require('../../../report/expect-report');
const apiClient = require('../../../commons/promotion/process-s3-file/api-client');
const common = require('../../../commons/promotion/process-s3-file/assertions');
const tier = require('../../../commons/promotion/process-s3-file/import-lotuss-promotion-tier-assertions');
const { processBody, queueJob, finishJob } = require('../../../commons/promotion/process-s3-file/job-flow');
const { resolveForEnv } = require('../../../dataset/promotion/process-s3-file/common');
const { loadTierCsv } = require('../../../commons/promotion/process-s3-file/tier-csv');
const {
  FUNCTION_NAME,
  VALIDATION_CASES,
  FILE_LEVEL_CASES,
  IMPORT_CASES,
} = require('../../../dataset/promotion/process-s3-file/import-lotuss-promotion-tier');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

// Jira AZP-17314 -- import_lotuss_promotion_tier via POST
// /promotion/process_s3_file. Flow per TC (from the QA sheet):
//   1. process_s3_file -> job accepted ("IN QUEUE") with a job_code
//   2. get_s3_job_status -> the job's real result (polled, see job-flow.js)
//   3. (TC_06-08) get_promos by group_id -> v2/get_promo_detail
test.describe('Promotion process_s3_file: import_lotuss_promotion_tier (AZP-17314)', () => {
  // TC_01/TC_02 -- request validation, answered synchronously.
  VALIDATION_CASES.forEach((tc) => {
    taggedTest(['smoke', 'regression'])(`${tc.id}: ${tc.title}`, async ({ request }) => {
      const filename = resolveForEnv(tc.filename);
      const { response, responseBody } = await apiClient.processS3File(
        request,
        tc.sellerId,
        processBody(tc.functionName, { filename }),
      );
      common.expectSimpleError(response, responseBody, tc.expectedMsg, `${tc.id} process_s3_file`);
    });
  });

  // TC_03-TC_05 -- whole-file outcomes: job accepted, then FAILs (or
  // succeeds with nothing to process, TC_04).
  FILE_LEVEL_CASES.forEach((tc) => {
    taggedTest(['regression'])(`${tc.id}: ${tc.title}`, async ({ request }) => {
      test.setTimeout(120000);
      const label = tc.id;
      const filename = resolveForEnv(tc.filename);
      const jobCode = await queueJob(request, {
        sellerId: tc.sellerId,
        body: processBody(FUNCTION_NAME, { filename }),
        label,
        expectQueued: (body, step) => tier.expectTierQueued(body, { sellerId: tc.sellerId, filename, queuedStatus: tc.queuedStatus }, step),
      });
      const { response, responseBody } = await finishJob(request, { sellerId: tc.sellerId, jobCode, label });
      tier.expectTierNothingProcessed(
        response,
        responseBody,
        {
          status: tc.expectedJob.status,
          sellerId: tc.sellerId,
          filename,
          jobCode,
          remark: tc.expectedJob.remark,
          checkCounters: tc.expectedJob.checkCounters,
        },
        `${label} get_s3_job_status`,
      );
    });
  });

  // TC_06-TC_08 -- real imports, then verify the promotions themselves.
  IMPORT_CASES.forEach((tc) => {
    taggedTest(['regression'])(`${tc.id}: ${tc.title}`, async ({ request }) => {
      test.setTimeout(240000);
      const label = tc.id;
      const filename = resolveForEnv(tc.filename);
      // Local copy of the CSV on S3 -> expected promotions (see tier-csv.js).
      const csv = loadTierCsv(filename, tc.sellerId);
      // ALL_SUCCESS: every group in the file must be created.
      const verifyGroupIds = resolveForEnv(tc.verifyGroupIds) || (tc.outcome === 'ALL_SUCCESS' ? csv.groupIds : []);
      const jobCode = await queueJob(request, {
        sellerId: tc.sellerId,
        body: processBody(FUNCTION_NAME, { filename }),
        label,
        expectQueued: (body, step) => tier.expectTierQueued(body, { sellerId: tc.sellerId, filename }, step),
      });
      const { response, responseBody } = await finishJob(request, { sellerId: tc.sellerId, jobCode, label });
      tier.expectTierImportOutcome(
        response,
        responseBody,
        { sellerId: tc.sellerId, filename, jobCode, outcome: tc.outcome, expected: tc.expected },
        `${label} get_s3_job_status`,
      );
      const skipGroupIds = responseBody.data.skip_group_ids || [];
      // The job counts every group whose rows match the seller; a different
      // number means the file on S3 is not the local copy.
      expect(
        responseBody.data.total_group_id_processed,
        `${label}: total_group_id_processed should equal the ${csv.groupIds.length} groups in the local copy ${csv.file} `
          + '-- if not, the file on S3 differs from dataset/promotion/process-s3-file/files/import-lotuss-promotion-tier/',
      ).toBe(csv.groupIds.length);

      // Groups with one bad row must be skipped whole, and nothing of them
      // may have been created.
      const expectSkipped = resolveForEnv(tc.expectSkippedGroupIds) || [];
      if (expectSkipped.length > 0) {
        await test.step(`group(s) with one invalid row skipped whole [${expectSkipped.join(', ')}]`, async () => {
          // get_promos first: if the group is missing from skip_group_ids,
          // this tells apart "imported anyway" (promotion found) from
          // "dropped silently / never read" (nothing found).
          for (const groupId of expectSkipped) {
            // eslint-disable-next-line no-await-in-loop
            const res = await apiClient.getPromos(request, tc.sellerId, { filter: { group_id: groupId } });
            common.expectNoPromotions(res.response, res.responseBody, { what: `skipped group_id ${groupId}` }, `${label} get_promos(${groupId})`);
          }
          tier.expectGroupsSkipped(responseBody, expectSkipped, `${label} get_s3_job_status`);
        });
      }

      if (tc.outcome === 'EXACT') {
        const exp = tc.expected;
        // Skipped, ignored and "SKU not found" groups: nothing created.
        const noPromo = [
          ...exp.skipGroupIds.map((id) => [id, 'skipped']),
          ...exp.ignoredGroupIds.map((id) => [id, 'ignored (website_ids != seller)']),
          ...exp.noPromotionGroupIds.map((id) => [id, 'SKU not found']),
        ];
        for (const [groupId, why] of noPromo) {
          // eslint-disable-next-line no-await-in-loop
          await test.step(`get_promos group_id ${groupId} -- ${why}, should be empty`, async () => {
            if (why !== 'skipped') {
              expect(skipGroupIds.includes(groupId), `${label}: group_id ${groupId} (${why}) should NOT be in skip_group_ids`).toBe(false);
            }
            const res = await apiClient.getPromos(request, tc.sellerId, { filter: { group_id: groupId } });
            common.expectNoPromotions(res.response, res.responseBody, { what: `${why} group_id ${groupId}` }, `${label} get_promos(${groupId})`);
          });
        }
        // Groups that must be created, with the right active flag.
        const promotionIds = [];
        for (const { groupId } of exp.createdGroups) {
          // eslint-disable-next-line no-await-in-loop
          await test.step(`get_promos group_id ${groupId} -- should be created`, async () => {
            const res = await apiClient.getPromos(request, tc.sellerId, { filter: { group_id: groupId } });
            const step = `${label} get_promos(${groupId})`;
            promotionIds.push(...common.expectPromotionsFound(res.response, res.responseBody, { sellerId: tc.sellerId, match: { group_id: groupId } }, step));
            tier.expectTierPromos(res.responseBody, step);
          });
        }
        await test.step(`v2/get_promo_detail [${promotionIds.join(', ')}] -- tier fields + is_active`, async () => {
          const res = await apiClient.getPromoDetail(request, tc.sellerId, promotionIds);
          const step = `${label} get_promo_detail`;
          const promos = common.expectPromoDetailsReturned(res.response, res.responseBody, { sellerId: tc.sellerId, promotionIds }, step);
          tier.expectTierPromotionDetails(promos, { groupIds: exp.createdGroups.map((g) => g.groupId) }, step);
          exp.createdGroups.forEach((g) => tier.expectPromotionActive(promos, g, step));
          tier.expectTierPromotionsMatchCsv(res.responseBody.data.promotions || [], csv, exp.createdGroups.map((g) => g.groupId), step);
        });
        return;
      }

      if (tc.outcome === 'ALL_FAIL') {
        // Nothing in the file was valid -> none of the skipped groups may
        // exist as a promotion.
        for (const groupId of skipGroupIds) {
          // eslint-disable-next-line no-await-in-loop
          await test.step(`get_promos group_id ${groupId} (should be empty)`, async () => {
            const res = await apiClient.getPromos(request, tc.sellerId, { filter: { group_id: groupId } });
            common.expectNoPromotions(res.response, res.responseBody, { what: `skipped group_id ${groupId}` }, `${label} get_promos(${groupId})`);
          });
        }
        return;
      }

      if (verifyGroupIds.length === 0) {
        throw new Error(
          `${label}: no verifyGroupIds configured for env "${process.env.env || 'dev'}" -- add the group_ids `
            + 'from this CSV in dataset/promotion/process-s3-file/import-lotuss-promotion-tier.js',
        );
      }
      // A group we expect to be created must not be one the job skipped --
      // if it is, the dataset config (not the API) is what's wrong.
      const wronglyConfigured = verifyGroupIds.filter((groupId) => skipGroupIds.includes(groupId));
      if (wronglyConfigured.length > 0) {
        throw new Error(
          `${label}: verifyGroupIds [${wronglyConfigured.join(', ')}] were SKIPPED by this job `
            + `(skip_group_ids: [${skipGroupIds.join(', ')}]) -- pick group_ids of VALID rows in the CSV`,
        );
      }

      const promotionIds = [];
      for (const groupId of verifyGroupIds) {
        // eslint-disable-next-line no-await-in-loop
        await test.step(`get_promos group_id ${groupId}`, async () => {
          const res = await apiClient.getPromos(request, tc.sellerId, { filter: { group_id: groupId } });
          const step = `${label} get_promos(${groupId})`;
          promotionIds.push(...common.expectPromotionsFound(res.response, res.responseBody, {
            sellerId: tc.sellerId,
            match: { group_id: groupId },
            hint: 'check that this group_id is really in the CSV on S3 for this env -- dataset verifyGroupIds',
          }, step));
          tier.expectTierPromos(res.responseBody, step);
        });
      }

      await test.step(`v2/get_promo_detail [${promotionIds.join(', ')}]`, async () => {
        const res = await apiClient.getPromoDetail(request, tc.sellerId, promotionIds);
        const step = `${label} get_promo_detail`;
        const promos = common.expectPromoDetailsReturned(res.response, res.responseBody, { sellerId: tc.sellerId, promotionIds }, step);
        tier.expectTierPromotionDetails(promos, { groupIds: verifyGroupIds }, step);
        tier.expectTierPromotionsMatchCsv(res.responseBody.data.promotions || [], csv, verifyGroupIds, step);
      });
    });
  });
});
