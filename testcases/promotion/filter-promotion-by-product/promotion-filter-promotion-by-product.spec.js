const { test } = require('@playwright/test');
const { expect } = require('../../../report/expect-report');
const apiClient = require('../../../commons/promotion/filter-promotion-by-product/api-client');
const assertions = require('../../../commons/promotion/filter-promotion-by-product/assertions');
const {
  SELLER_ID,
  todayEndOfDayString,
  PROMOTION_SETUP,
  FINAL_CLOSE_UPDATE,
} = require('../../../dataset/promotion/filter-promotion-by-product/setup-promos');
const { FILTER_TEST_CASES, PRODUCT_ID } = require('../../../dataset/promotion/filter-promotion-by-product/filter-test-cases');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

// Jira AZP-15476 ("filter promotion by products"). Required workflow per
// Fuji (2026-11-16): CREATE all 18 fixture promos fresh -> UPDATE each
// one once (re-saving the same data, exercising update_promo) -> run the
// filter_promotion_by_product TCs against them -> finally UPDATE all 18
// again to close them out (is_active: false, end_date: 20260221235959).
//
// promotion_id is server-assigned (just like cominv's store_id turned out
// to be, on a reseedable shared UAT environment), so it is captured fresh
// at create time into `promotionIds` below and never hardcoded.
// `promotionIds[n]` (1-indexed) is the real server promotion_id for
// setup-promos.js's position n / the sheet's own "promotion id ตัวที่ n".
const promotionIds = {};

// 2026-11-19: this whole module (api-client.js, assertions.js,
// setup-promos.js, this spec file) was deleted by a teammate's
// "Consolidate API test flows and reporting" pull (commits 788d1cc /
// 01ffe57) -- git history (commit f9d8fdf) still had every line, so
// nothing was rebuilt from scratch. What changed going back in:
//   - api-client.js now sends the A-Tid header (missing before -- see
//     commons/promotion/query-products-badge/api-client.js's own
//     convention) and calls setAssertionEndpoint() instead of the now-
//     removed commons/promotion/result-logger.js attachResult().
//   - assertions.js and this file now import expect from
//     report/expect-report.js instead of @playwright/test, so every
//     check here is picked up by the same report/custom-reporter.js
//     HTML report every other promotion sub-suite uses -- the old
//     attachReportRow()/html-reporter.js mechanism is gone, its job is
//     now done by passing the same Thai expected/actual detail straight
//     into each expect()'s own message instead of a separate attachment.
//   - dataset/.../filter-test-cases.js and endpoints/.../endpoints.js
//     were never touched by the team's pull, so the 14 TCs (incl. every
//     catchUpProbe) and the endpoint URLs are exactly as before.

// Every one of the 3 setup/teardown phases below (create, mid-point
// update, final close) attempts ALL 18 positions even if some fail --
// this matters especially for the final close, since leaving some of the
// 18 fixture promos dangling ACTIVE on the shared UAT environment after a
// failed run is worse than a clean "N/18 failed" report. Each phase still
// throws (and fails its beforeAll/afterAll) if anything went wrong, but
// only after every position has been attempted, with the real response
// body of each failure included in the error for diagnosis.
async function runAllPositions(label, action) {
  const errors = [];
  console.log(`[${label}] starting (${PROMOTION_SETUP.length} positions)...`);
  for (let position = 1; position <= PROMOTION_SETUP.length; position += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await action(position);
      console.log(`[${label}] #${position}/${PROMOTION_SETUP.length} OK`);
    } catch (err) {
      console.log(`[${label}] #${position}/${PROMOTION_SETUP.length} FAILED: ${err.message}`);
      errors.push(`  #${position}: ${err.message}`);
    }
  }
  console.log(`[${label}] done: ${PROMOTION_SETUP.length - errors.length}/${PROMOTION_SETUP.length} succeeded`);
  if (errors.length) {
    throw new Error(`${label}: ${errors.length}/${PROMOTION_SETUP.length} position(s) failed:\n${errors.join('\n')}`);
  }
}

// Empirically confirmed (2026-11-16, via a standalone single-promo probe
// -- scripts/debug-promo-timing-azp15476.js): there's a real indexing/
// cache delay between create_promo/update_promo and when
// filter_promotion_by_product reflects the change. For a SINGLE promo,
// it was still MISSING immediately after create/update and at +5s, but
// present at +15s. For a full batch of 18 on a real run, item-list-based
// matches (positions 1-11/13-15) caught up within ~4 minutes, but the
// one CATEGORY-only match (#16, condition_cat_list only, no item list)
// still hadn't caught up even then -- category-based matching may use a
// separate, slower reindex path than item-based matching. Polls longer
// still (up to ~7 minutes) and THROWS with the exact positions still
// stale if it never converges, instead of silently proceeding into a
// confusing TC failure.
async function waitForFilterIndexToCatchUp(request) {
  // The broadest TC (category_ids: [999999], matches every position
  // except #12/#17/#18) is used as the probe query: if the index has
  // caught up for this one, it's caught up for every narrower TC too,
  // since they all read from the same underlying data.
  const expectedPositions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16];
  const maxAttempts = 40;
  const delayMs = 10000;

  console.log(`[index poll] starting, will check every ${delayMs / 1000}s for up to ${maxAttempts} attempts...`);
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const { responseBody } = await apiClient.filterPromotionByProduct(request, SELLER_ID, {
      seller_id: SELLER_ID,
      products: [{ product_id: PRODUCT_ID, category_ids: [999999], is_eligible_for_promotion: 1 }],
    });
    const entry = responseBody.data.products.find((p) => p.product_id === PRODUCT_ID);
    const ids = entry ? entry.promotion_ids : [];
    const stillMissing = expectedPositions.filter((position) => !ids.includes(promotionIds[position]));
    if (stillMissing.length === 0) {
      console.log(`[index poll] attempt ${attempt}/${maxAttempts}: all caught up!`);
      return;
    }
    console.log(`[index poll] attempt ${attempt}/${maxAttempts}: still missing ${stillMissing.join(', ')}`);
    if (attempt === maxAttempts) {
      throw new Error(
        `filter index never caught up after ${maxAttempts} attempts (~${(maxAttempts * delayMs) / 60000} min): `
          + `still missing ${stillMissing.map((p) => `#${p} (promotion_id ${promotionIds[p]})`).join(', ')}`,
      );
    }
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
}

// Dedicated catch-up probe for a SPECIFIC filter field/dimension that can
// lag independently of the general category-based probe above.
// waitForFilterIndexToCatchUp only probes with category_ids, so "all
// caught up" there does NOT prove any other filter field has caught up
// too. Confirmed on two separate real runs (2026-11-16):
//   - shipping_method_id: TC_shipping_method_1 reported baseline position
//     #13 (unrelated to the AZP-15476 bug) missing even though the
//     category probe had already said "caught up".
//   - end_date_after: TC_end_date_after reported EVERY baseline position
//     missing, moments after the category probe passed on its very
//     first attempt -- end_date is the one field the mid-point UPDATE
//     step re-writes for every promo, and its filter path apparently has
//     its own, independently-lagging reindex.
// `baselinePositions` is supplied by the call site as the TC's full
// `includePositions` (2026-11-19 change -- see dataset/.../filter-test-
// cases.js's header comment for why one hand-picked baseline position
// was not enough: reindexing lag turned out to be per-document, so
// "baseline #1 is ready" never implied "every other include position for
// this same query is ready too"). This is safe/non-circular here because
// includePositions never carries the kind of bug-ambiguity that would
// make a timeout mean "maybe this is the bug" instead of "still lagging"
// -- that ambiguity, when it exists, lives in excludePositions, or in
// TCs that get no catchUpProbe at all.
async function waitForFilterDimensionToCatchUp(request, { extraFields, productOverrides, baselinePositions, label }) {
  // baselinePositions is always passed in by the caller below as this
  // TC's own tc.includePositions (see the forEach loop) -- never read
  // from the dataset file's catchUpProbe object anymore (2026-11-19).
  const maxAttempts = 30;
  const delayMs = 10000;

  console.log(`[${label} index poll] starting, will check every ${delayMs / 1000}s for up to ${maxAttempts} attempts...`);
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const { responseBody } = await apiClient.filterPromotionByProduct(request, SELLER_ID, {
      seller_id: SELLER_ID,
      ...extraFields,
      products: [{
        product_id: PRODUCT_ID,
        category_ids: [],
        is_eligible_for_promotion: 1,
        ...productOverrides,
      }],
    });
    const entry = responseBody.data.products.find((p) => p.product_id === PRODUCT_ID);
    const ids = entry ? entry.promotion_ids : [];
    const stillMissing = baselinePositions.filter((position) => !ids.includes(promotionIds[position]));
    if (stillMissing.length === 0) {
      console.log(`[${label} index poll] attempt ${attempt}/${maxAttempts}: all caught up!`);
      return;
    }
    console.log(`[${label} index poll] attempt ${attempt}/${maxAttempts}: still missing ${stillMissing.join(', ')}`);
    if (attempt === maxAttempts) {
      throw new Error(
        `${label} filter index never caught up after ${maxAttempts} attempts (~${(maxAttempts * delayMs) / 60000} min): `
          + `still missing ${stillMissing.map((p) => `#${p} (promotion_id ${promotionIds[p]})`).join(', ')}`,
      );
    }
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
}

// NOT .serial() -- the 14 filter TCs below are independent of EACH
// OTHER (they only depend on the shared beforeAll fixture state, not on
// one another), so one TC failing shouldn't skip the rest. playwright.
// config.js already sets workers:1 and fullyParallel is unset (false),
// so they still run one at a time in order -- .serial() only added the
// "stop on first failure" behavior, which we don't want here.
test.describe('Promotion filter_promotion_by_product API (AZP-15476)', () => {
  test.beforeAll(async ({ request }) => {
    // 36 sequential create+update calls plus up to ~7 minutes of polling for
    // the filter index to catch up (see waitForFilterIndexToCatchUp)
    // comfortably exceeds the project's default 30s test timeout
    // (playwright.config.js).
    test.setTimeout(480000);

    // 1) CREATE all 18 fixture promotions.
    await runAllPositions('setup: create promos', async (position) => {
      const createBody = PROMOTION_SETUP[position - 1];
      const { response, responseBody } = await apiClient.createPromo(request, SELLER_ID, createBody);
      assertions.expectHttpOk(response, responseBody, `create promo #${position}`);
      assertions.expectPromoMutationSuccess(responseBody, `create promo #${position}`);
      promotionIds[position] = responseBody.data.promotion.promotion_id;
    });

    // 2) UPDATE every one of those 18 promos once (per A20/A21: re-send
    // the same payload plus the real promotion_id, with end_date
    // refreshed to "today" again).
    await runAllPositions('setup: mid-point update promos', async (position) => {
      const updateBody = {
        ...PROMOTION_SETUP[position - 1],
        promotion_id: promotionIds[position],
        end_date: todayEndOfDayString(),
      };
      const { response, responseBody } = await apiClient.updatePromo(request, SELLER_ID, updateBody);
      assertions.expectHttpOk(response, responseBody, `mid-point update promo #${position}`);
      assertions.expectPromoMutationSuccess(responseBody, `mid-point update promo #${position}`);
    });

    // 2.5) Wait for the filter endpoint's index to catch up with all 18
    // creates+updates before running any filter TC (see comment above).
    await waitForFilterIndexToCatchUp(request);
  });

  test.afterAll(async ({ request }) => {
    // 18 sequential close calls -- same timeout reasoning as beforeAll above.
    test.setTimeout(180000);

    // 4) Close out all 18 promos: is_active: false, end_date fixed to
    // 20260221235959 (Fuji's explicit value, overriding the sheet's own
    // literal "20261116235959" in cell A40). Runs even for positions
    // whose id wasn't captured (e.g. create failed) -- those are skipped
    // individually rather than aborting the rest.
    await runAllPositions('teardown: final close update promos', async (position) => {
      if (promotionIds[position] === undefined) {
        throw new Error('no promotion_id captured for this position (create must have failed) -- nothing to close');
      }
      const closeBody = {
        ...PROMOTION_SETUP[position - 1],
        promotion_id: promotionIds[position],
        ...FINAL_CLOSE_UPDATE,
      };
      const { response, responseBody } = await apiClient.updatePromo(request, SELLER_ID, closeBody);
      assertions.expectHttpOk(response, responseBody, `final close update promo #${position}`);
      assertions.expectPromoMutationSuccess(responseBody, `final close update promo #${position}`);
    });
  });

  // 3) The actual TCs under test.
  FILTER_TEST_CASES.forEach((tc) => {
    taggedTest(['smoke', 'regression'])(tc.name, async ({ request }) => {
      if (tc.catchUpProbe) {
        // Allow extra time for this TC's own dedicated catch-up poll on
        // top of the normal API call (playwright.config.js's default is
        // only 30s).
        test.setTimeout(360000);
        // baselinePositions always comes from this TC's own includePositions
        // now, not from tc.catchUpProbe (see comment on
        // waitForFilterDimensionToCatchUp above).
        await waitForFilterDimensionToCatchUp(request, { ...tc.catchUpProbe, baselinePositions: tc.includePositions });
      }

      const { response, responseBody } = await apiClient.filterPromotionByProduct(request, SELLER_ID, tc.requestBody);
      assertions.expectHttpOk(response, responseBody, tc.name);

      if (tc.expectNoEntry || tc.expectEmptyPromotionIds) {
        assertions.expectFilterPromotionByProductResponse(responseBody, {
          stepName: tc.name,
          productId: tc.productId,
          expectNoEntry: tc.expectNoEntry,
          expectEmptyPromotionIds: tc.expectEmptyPromotionIds,
        });
        return;
      }

      assertions.expectFilterPromotionByProductResponse(responseBody, { stepName: tc.name, productId: tc.productId });

      const entry = responseBody.data.products.find((p) => p.product_id === tc.productId);
      const actualIds = entry.promotion_ids;

      const missing = (tc.includePositions || [])
        .filter((position) => !actualIds.includes(promotionIds[position]))
        .map((position) => `#${position} (promotion_id ${promotionIds[position]})`);
      const unexpected = (tc.excludePositions || [])
        .filter((position) => actualIds.includes(promotionIds[position]))
        .map((position) => `#${position} (promotion_id ${promotionIds[position]})`);

      // The Thai "ต้องพบ/ต้องไม่พบ" detail that used to go into a separate
      // attachReportRow() attachment (html-reporter.js, now removed) now
      // goes straight into each expect()'s own message instead -- the
      // shared report/custom-reporter.js HTML report renders that message
      // next to the actual/expected values for every TC, including failing
      // ones, the same way it already does for every other promotion
      // sub-suite.
      const includeSummary = (tc.includePositions || [])
        .map((position) => `#${position}(${promotionIds[position]})`)
        .join(', ');
      const excludeSummary = (tc.excludePositions || [])
        .map((position) => `#${position}(${promotionIds[position]})`)
        .join(', ');

      expect(
        missing,
        `${tc.name}: ต้องพบ (include): ${includeSummary || '-'} | promotion_ids ที่ตอบกลับจริง: [${actualIds.join(', ')}] | ขาดไป: ${missing.join(', ') || '-'}`,
      ).toEqual([]);
      expect(
        unexpected,
        `${tc.name}: ต้องไม่พบ (exclude): ${excludeSummary || '-'} | promotion_ids ที่ตอบกลับจริง: [${actualIds.join(', ')}] | ไม่ควรพบแต่พบ: ${unexpected.join(', ') || '-'}`,
      ).toEqual([]);
    });
  });
});
