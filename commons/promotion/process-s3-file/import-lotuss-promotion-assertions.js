// import_lotuss_promotion (AZP-14773) -- job counters are per CSV ROW /
// rms_id: total_row_processed, total_row_skipped (+ skipped_row: row
// numbers whose rms_id couldn't even be read) and total_rms_id_failed
// (+ failed_rms_id: rms_ids that were read but failed later).
const { expect } = require('../../../report/expect-report');
const { expectJobIdentity, expectJobFinished, expectRemark } = require('./assertions');

const FUNCTION_NAME = 'import_lotuss_promotion';

function expectImportQueued(body, { sellerId, filename }, stepName) {
  expect(body.code, `${stepName}: code`).toBe('success');
  expectJobIdentity(body, { functionName: FUNCTION_NAME, sellerId, filename }, stepName);
  expect(body.data.status, `${stepName}: data.status`).toBe('IN QUEUE');
  expect(body.data.total_row_processed, `${stepName}: data.total_row_processed`).toBe(0);
  expect(body.data.total_row_skipped, `${stepName}: data.total_row_skipped`).toBe(0);
  expect(body.data.total_rms_id_failed, `${stepName}: data.total_rms_id_failed`).toBe(0);
  expect(body.data.skipped_row, `${stepName}: data.skipped_row`).toEqual([]);
  expect(body.data.failed_rms_id, `${stepName}: data.failed_rms_id`).toEqual([]);
}

// TC_05 (file not found) / TC_06 (header only): the whole file ends with
// nothing processed. TC_07 (bad columns): FAIL, counters not specified by
// the sheet ("xx"), so checkCounters: false.
function expectImportFileLevel(response, body, { status, sellerId, filename, jobCode, remark, checkCounters = true }, stepName) {
  expectJobFinished(response, body, { status, functionName: FUNCTION_NAME, sellerId, filename, jobCode }, stepName);
  expectRemark(body, remark, stepName);
  if (!checkCounters) return;
  expect(body.data.total_row_processed, `${stepName}: data.total_row_processed`).toBe(0);
  expect(body.data.total_row_skipped, `${stepName}: data.total_row_skipped`).toBe(0);
  expect(body.data.total_rms_id_failed, `${stepName}: data.total_rms_id_failed`).toBe(0);
}

// TC_08/09/10 -- outcome of a real import. From the sheet's real DEV
// responses, total_row_processed counts every row, bad ones included
// (TC_09: processed 9, skipped 1; TC_10: processed 6, skipped 1 + failed 5).
//   ALL_SUCCESS: SUCCESS, nothing skipped/failed
//   PARTIAL:     FAIL, 0 < skipped + failed < processed
//   ALL_FAIL:    FAIL, skipped + failed == processed > 0
function expectImportOutcome(response, body, { sellerId, filename, jobCode, outcome }, stepName) {
  const status = outcome === 'ALL_SUCCESS' ? 'SUCCESS' : 'FAIL';
  expectJobFinished(response, body, { status, functionName: FUNCTION_NAME, sellerId, filename, jobCode }, stepName);

  const processed = body.data.total_row_processed;
  const skipped = body.data.total_row_skipped;
  const failed = body.data.total_rms_id_failed;
  const bad = skipped + failed;
  expect(processed, `${stepName}: data.total_row_processed should be > 0`).toBeGreaterThan(0);
  expect((body.data.skipped_row || []).length, `${stepName}: skipped_row length should equal total_row_skipped`).toBe(skipped);
  expect((body.data.failed_rms_id || []).length, `${stepName}: failed_rms_id length should equal total_rms_id_failed`).toBe(failed);

  if (outcome === 'ALL_SUCCESS') {
    expect(bad, `${stepName}: total_row_skipped + total_rms_id_failed`).toBe(0);
  } else if (outcome === 'PARTIAL') {
    expect(bad, `${stepName}: some rows should be skipped/failed`).toBeGreaterThan(0);
    expect(bad, `${stepName}: some rows should still succeed (skipped + failed < processed)`).toBeLessThan(processed);
  } else if (outcome === 'ALL_FAIL') {
    expect(bad, `${stepName}: every row should be skipped/failed (skipped + failed == processed)`).toBe(processed);
  } else {
    throw new Error(`${stepName}: unknown outcome "${outcome}"`);
  }
}

// v2/get_promo_detail promotions of an import: reference_id is saved
// (= the CSV rms_id) and must be one of the ones looked up.
function expectImportedPromotionDetails(promos, { referenceIds }, stepName) {
  promos.forEach((promo) => {
    expect(
      referenceIds.includes(promo.reference_id),
      `${stepName}: promotion_id ${promo.promotion_id}: reference_id ${promo.reference_id} should be one of [${referenceIds.join(', ')}]`,
    ).toBe(true);
  });
}

module.exports = {
  FUNCTION_NAME,
  expectImportQueued,
  expectImportFileLevel,
  expectImportOutcome,
  expectImportedPromotionDetails,
};
