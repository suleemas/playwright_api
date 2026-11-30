// import_lotuss_promotion_tier (AZP-17314) -- job counters are per GROUP:
// total_group_id_processed / total_group_id_skipped / skip_group_ids.
const { expect } = require('../../../report/expect-report');
const {
  UNSET_UINT32,
  isUint,
  expectJobIdentity,
  expectJobFinished,
  expectRemark,
} = require('./assertions');
const { bangkokDateToUtc, skuCount } = require('./tier-csv');

const FUNCTION_NAME = 'import_lotuss_promotion_tier';
const TIER_TEMPLATE = 'BUY_X_GET_DISCOUNT_TIER';

// process_s3_file accepted the job. queuedStatus is a literal status
// ("IN QUEUE") or "NOT_FAIL" (only check status != FAIL).
function expectTierQueued(body, { sellerId, filename, queuedStatus = 'IN QUEUE' }, stepName) {
  expect(body.code, `${stepName}: code`).toBe('success');
  expectJobIdentity(body, { functionName: FUNCTION_NAME, sellerId, filename }, stepName);
  if (queuedStatus === 'NOT_FAIL') {
    expect(body.data.status, `${stepName}: data.status should not be FAIL`).not.toBe('FAIL');
  } else {
    expect(body.data.status, `${stepName}: data.status`).toBe(queuedStatus);
  }
  expect(body.data.total_group_id_processed, `${stepName}: data.total_group_id_processed`).toBe(0);
  expect(body.data.total_group_id_skipped, `${stepName}: data.total_group_id_skipped`).toBe(0);
}

// TC_03/TC_04/TC_05 -- whole-file outcomes: nothing processed at all.
// checkCounters: false = only status/remark are checked (the sheet doesn't
// say how the rows are counted for that file).
function expectTierNothingProcessed(response, body, { status, sellerId, filename, jobCode, remark, checkCounters = true }, stepName) {
  expectJobFinished(response, body, { status, functionName: FUNCTION_NAME, sellerId, filename, jobCode }, stepName);
  expectRemark(body, remark, stepName);
  if (!checkCounters) return;
  expect(body.data.total_group_id_processed, `${stepName}: data.total_group_id_processed`).toBe(0);
  expect(body.data.total_group_id_skipped, `${stepName}: data.total_group_id_skipped`).toBe(0);
}

// TC_06/07/08 -- outcome of a real import. From the sheet's real
// responses: total_group_id_processed counts EVERY group in the file
// (skipped ones included -- e.g. TC_07: processed 32, skipped 20; TC_08:
// processed 19, skipped 19), and skip_group_ids lists exactly the skipped
// ones.
//   ALL_SUCCESS: SUCCESS, nothing skipped
//   PARTIAL:     FAIL, 0 < skipped < processed
//   ALL_FAIL:    FAIL, skipped == processed > 0
//   EXACT:       FAIL, processed / skipped / skip_group_ids exactly as
//                `expected` in the dataset
function expectTierImportOutcome(response, body, { sellerId, filename, jobCode, outcome, expected }, stepName) {
  const status = outcome === 'ALL_SUCCESS' ? 'SUCCESS' : 'FAIL';
  expectJobFinished(response, body, { status, functionName: FUNCTION_NAME, sellerId, filename, jobCode }, stepName);

  const processed = body.data.total_group_id_processed;
  const skipped = body.data.total_group_id_skipped;
  const skipIds = body.data.skip_group_ids || [];
  expect(processed, `${stepName}: data.total_group_id_processed should be > 0`).toBeGreaterThan(0);
  expect(skipIds.length, `${stepName}: skip_group_ids length should equal total_group_id_skipped`).toBe(skipped);

  if (outcome === 'ALL_SUCCESS') {
    expect(skipped, `${stepName}: data.total_group_id_skipped`).toBe(0);
  } else if (outcome === 'PARTIAL') {
    expect(skipped, `${stepName}: data.total_group_id_skipped should be > 0`).toBeGreaterThan(0);
    expect(skipped, `${stepName}: some groups should still succeed (skipped < processed)`).toBeLessThan(processed);
  } else if (outcome === 'EXACT') {
    expect(processed, `${stepName}: data.total_group_id_processed`).toBe(expected.processed);
    const want = [...expected.skipGroupIds].sort((a, b) => a - b);
    const got = [...skipIds].sort((a, b) => a - b);
    const missing = want.filter((id) => !got.includes(id));
    const extra = got.filter((id) => !want.includes(id));
    expect(
      { missing, extra },
      `${stepName}: skip_group_ids should be exactly [${want.join(', ')}] (missing = should be skipped but wasn't, extra = skipped but shouldn't be)`,
    ).toEqual({ missing: [], extra: [] });
    expect(skipped, `${stepName}: data.total_group_id_skipped`).toBe(want.length);
  } else if (outcome === 'ALL_FAIL') {
    expect(skipped, `${stepName}: every group should be skipped (skipped == processed)`).toBe(processed);
  } else {
    throw new Error(`${stepName}: unknown outcome "${outcome}"`);
  }
}

// Groups the dataset says must be skipped as a whole (one bad row skips
// the entire group -- sheet TC_07 "skip ทั้ง group id").
function expectGroupsSkipped(body, groupIds, stepName) {
  const skipIds = body.data.skip_group_ids || [];
  groupIds.forEach((groupId) => {
    expect(
      skipIds.includes(groupId),
      `${stepName}: group_id ${groupId} should be in skip_group_ids (one row invalid -> whole group skipped) | processed ${body.data.total_group_id_processed}, skipped ${body.data.total_group_id_skipped} | skip_group_ids: [${skipIds.join(', ')}]`,
    ).toBe(true);
  });
}

// Extra checks on get_promos results for one group_id.
function expectTierPromos(body, stepName) {
  (body.data.promotions || []).forEach((promo, index) => {
    expect(promo.promotion_template, `${stepName}: promotions[${index}].promotion_template`).toBe(TIER_TEMPLATE);
  });
}

// v2/get_promo_detail promotions (already checked for ids/seller by
// expectPromoDetailsReturned). Sheet conditions: group_id uint + correct
// value, condition[].reference_tier_id uint, value[].product_discount_percent
// double, template BUY_X_GET_DISCOUNT_TIER, reference_id not saved.
function expectTierPromotionDetails(promos, { groupIds }, stepName) {
  promos.forEach((promo) => {
    const label = `${stepName}: promotion_id ${promo.promotion_id}`;
    expect(promo.promotion_template, `${label}: promotion_template`).toBe(TIER_TEMPLATE);
    expect(isUint(promo.group_id), `${label}: group_id should be a uint`).toBe(true);
    expect(groupIds.includes(promo.group_id), `${label}: group_id ${promo.group_id} should be one of [${groupIds.join(', ')}]`).toBe(true);
    expect(promo.reference_id, `${label}: reference_id should not be saved (unset = ${UNSET_UINT32})`).toBe(UNSET_UINT32);
    // customer_tier is forced to [0] whatever the CSV holds (empty, spaces,
    // -1, 2, "0,1,1", "[0,1,1]", text...) -- one value per promotion
    // (promotion level, not per tier).
    expect(promo.customer_tier, `${label}: customer_tier should always be [0]`).toEqual([0]);

    const conditions = promo.condition || [];
    expect(conditions.length, `${label}: condition[] should not be empty`).toBeGreaterThan(0);
    conditions.forEach((cond, i) => {
      expect(isUint(cond.reference_tier_id), `${label}: condition[${i}].reference_tier_id should be a uint`).toBe(true);
    });

    const values = promo.value || [];
    expect(values.length, `${label}: value[] should not be empty`).toBeGreaterThan(0);
    values.forEach((val, i) => {
      expect(typeof val.product_discount_percent, `${label}: value[${i}].product_discount_percent should be a number`).toBe('number');
      expect(typeof val.product_discount, `${label}: value[${i}].product_discount should be a number`).toBe('number');
    });
  });
}

// Full check of each created promotion against its group's rows in the
// local CSV copy (commons/promotion/process-s3-file/tier-csv.js has the
// rules). Only fields that come from the CSV are checked; defaults such as
// priority or promotion_metadata are not.
// entries: get_promo_detail data.promotions ([{ badge, promotion }]).
function expectTierPromotionsMatchCsv(entries, csv, groupIds, stepName) {
  groupIds.forEach((groupId) => {
    const rows = csv.groups.get(groupId);
    const label = `${stepName}: group_id ${groupId}`;
    expect(Boolean(rows), `${label} should be a group in the local CSV copy ${csv.file}`).toBe(true);
    const matches = entries.filter((entry) => entry.promotion && entry.promotion.group_id === groupId);
    expect(matches.length, `${label}: get_promo_detail should return exactly one promotion for this group`).toBe(1);
    const { promotion: promo, badge } = matches[0];
    const first = rows[0];
    const where = `${label} (promotion_id ${promo.promotion_id}, ${csv.file} line ${rows.map((r) => r.line).join('/')})`;

    expect(promo.promotion_name, `${where}: promotion_name = name of line ${first.line}`).toBe(first.name);
    expect(promo.promotion_description, `${where}: promotion_description = description of line ${first.line}`).toBe(first.description);
    expect(promo.start_date, `${where}: start_date = from_date ${first.from_date} 00:00:00 +07 in UTC`).toBe(bangkokDateToUtc(first.from_date, false));
    expect(promo.end_date, `${where}: end_date = to_date ${first.to_date} 23:59:59 +07 in UTC`).toBe(bangkokDateToUtc(first.to_date, true));
    expect(promo.is_active, `${where}: is_active (import_behaviour ${first.import_behaviour}: 1 -> active, else inactive)`)
      .toBe(first.import_behaviour.trim() === '1' ? 1 : 0);

    const conditions = promo.condition || [];
    const values = promo.value || [];
    expect(conditions.length, `${where}: condition[] should have one tier per CSV row (${rows.length})`).toBe(rows.length);
    expect(values.length, `${where}: value[] should have one tier per CSV row (${rows.length})`).toBe(rows.length);
    const badgeIds = [...((badge && badge.product_id) || [])].sort((a, b) => a - b);

    rows.forEach((row) => {
      const tier = `${where}: tier rms_id ${row.rms_id} (line ${row.line})`;
      const index = conditions.findIndex((cond) => cond.reference_tier_id === Number(row.rms_id));
      expect(index, `${tier} should have a condition with reference_tier_id ${row.rms_id}`).toBeGreaterThanOrEqual(0);
      const cond = conditions[index];
      const val = values[index] || {};

      expect(cond.condition_item_qty, `${tier}: condition_item_qty = discount_step ${row.discount_step}`).toBe(Number(row.discount_step));
      const items = [...(cond.condition_item_list || [])].sort((a, b) => a - b);
      expect(items.length, `${tier}: condition_item_list should have one product_id per SKU in products "${row.products}"`).toBe(skuCount(row.products));
      expect(items, `${tier}: condition_item_list should equal badge.product_id`).toEqual(badgeIds);

      // slab_price_amount_off -> product_discount, slab_price_percent_off ->
      // product_discount_percent; the service keeps 6 decimals
      // (4.1234555 -> 4.123456), hence the tolerance.
      const percent = row.simple_action.trim() === 'slab_price_percent_off';
      const field = percent ? 'product_discount_percent' : 'product_discount';
      const other = percent ? 'product_discount' : 'product_discount_percent';
      const amount = Number(row.discount_amount);
      expect(
        Math.abs(val[field] - amount),
        `${tier}: value.${field} ${val[field]} should be discount_amount ${row.discount_amount} (${row.simple_action}, 6 decimals)`,
      ).toBeLessThanOrEqual(0.0000006);
      expect(val[other], `${tier}: value.${other} should be 0 for ${row.simple_action}`).toBe(0);
    });
  });
}

// is_active from v2/get_promo_detail: 1 = active, 0 = inactive
// (import_behaviour 1 -> active, anything else -> inactive).
function expectPromotionActive(promos, { groupId, active }, stepName) {
  promos.filter((promo) => promo.group_id === groupId).forEach((promo) => {
    expect(
      promo.is_active,
      `${stepName}: promotion_id ${promo.promotion_id} (group_id ${groupId}) is_active should be ${active ? 1 : 0}`,
    ).toBe(active ? 1 : 0);
  });
}

module.exports = {
  FUNCTION_NAME,
  expectTierQueued,
  expectTierNothingProcessed,
  expectTierImportOutcome,
  expectGroupsSkipped,
  expectTierPromos,
  expectTierPromotionDetails,
  expectPromotionActive,
  expectTierPromotionsMatchCsv,
};
