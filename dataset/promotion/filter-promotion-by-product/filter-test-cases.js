// filter_promotion_by_product TCs, transcribed from the AZP-15476 QA spec
// sheet (cells A24-A38) and resolved against the 18 fixture promotions in
// setup-promos.js (positions 1-18, 1-indexed = the sheet's own
// "promotion id ตัวที่ N" numbering).
//
// Three corrections applied on top of what the sheet literally says, per
// Fuji's explicit confirmation (2026-11-16) after flagging each as
// suspicious:
//   - TC_end_date_after: sheet's expected list was byte-identical to
//     TC_start_date_before's (copy-paste), wrongly excluding #5/#6/#13.
//     Since every promo's end_date is "today" (way after this TC's Feb
//     27, 2026 threshold), end_date_after can't be what excludes them --
//     corrected to include #5/#6/#13.
//   - TC_include_inactive_1 / TC_include_inactive_0: sheet gave identical
//     expected lists for both, and neither included #12 (is_active:
//     false), so the flag had no documented effect. Corrected so
//     include_inactive_promotion=1 includes #12 and =0 does not.
//   - TC_shipping_method_1 / TC_shipping_method_2 (the AZP-15476 bug
//     promos #17/#18): originally left asymmetric exactly as documented
//     (expecting #17 to appear for shipping_method_id=1), per Fuji's
//     confirmation that's the real/known bug the ticket is about. Several
//     real runs showed #17 missing, which was initially ambiguous since
//     it could've just been indexing lag -- but a run with a dedicated
//     catchUpProbe (see below) confirmed the shipping_method_id filter
//     path itself was ALREADY caught up (baseline position #13 present
//     on the very first probe attempt) and #17 was STILL absent. That's
//     a clean, isolated result, not lag -- CORRECTED (2026-11-16) to
//     expect #17 excluded, same as #18 (the bug no longer reproduces on
//     this environment).
//   - TC_end_date_after / TC_start_date_before_and_end_date_after: a
//     separate indexing-lag discovery (2026-11-16, see catchUpProbe
//     below) -- end_date is the one field the mid-point UPDATE step
//     re-writes for every promo, and its filter path can lag behind the
//     general category-based probe independently, same mechanism as the
//     shipping_method_id case above. One real run failed
//     TC_end_date_after with EVERY baseline position missing moments
//     after the general probe had passed on its very first attempt --
//     not a real behavior change, just not enough time for that
//     specific field's reindex. Both TCs got a dedicated catchUpProbe
//     (keyed off baseline position #1, always included) so a failure
//     here means something real, not leftover lag.
//
// TC_shipping_method_with_category_match (new, 2026-11-16, not from the
// original sheet): added after Fuji manually confirmed via Postman that
// shipping_method_id=1 + a NON-empty category_ids that actually matches a
// promo's own condition_cat_list (e.g. [1547601]) makes that promo show
// up for a completely ordinary, non-buggy reason -- plain category
// matching, nothing to do with the AZP-15476 bug (which is specifically
// about category_ids: [] -- see TC_shipping_method_1/2 above). This TC
// covers the combined-filter case the sheet never tested: #17 is expected
// here too, but for a legitimate reason this time, and -- the actually
// interesting assertion -- #18 must STILL be excluded even though its
// condition_cat_list matches too, because its shipping_method_id ([2])
// doesn't match the request's (1). That confirms shipping_method_id ANDs
// with the category/item match rather than being bypassed by it.
//
// Every TC whose filter path has been shown to lag independently of the
// general category-based probe in the spec file's beforeAll gets a
// `catchUpProbe` field: { extraFields, productOverrides, label }.
// extraFields/productOverrides are merged into a plain probe request
// (seller_id + the same product/category baseline every TC uses).
//
// baselinePositions (2026-11-19): no longer stored here -- the spec file
// now always polls using THIS TC's own `includePositions` as the
// readiness criterion, instead of one hand-picked position. Found on a
// real run (2026-11-19): TC_end_date_after's probe reported "all caught
// up" on attempt 1 (checking only baseline #1), yet the real assertion
// right after still found 10+ other include positions missing -- proof
// that reindexing lag is per-DOCUMENT, not just per-filter-dimension, so
// one baseline position can be ready while siblings under the exact same
// query are not. TC_promotion_template_point showed the same thing that
// run (#13/#14 specifically still missing after its probe passed).
// Using the TC's full includePositions as the probe target is safe
// (non-circular) for every TC here, because none of their includePositions
// carry "is this a bug or not" ambiguity -- that ambiguity only ever
// lives in excludePositions (e.g. TC_store_id's #13/#14 question, or the
// AZP-15476 shipping_method_id bug, now resolved) or in TCs that are
// exclude-only / trivial, which is exactly why those two never got a
// catchUpProbe in the first place.
//
// SELLER_ID (93) is shared by every TC's request body; PRODUCT_ID
// (1547601) is the product every TC filters on.

const SELLER_ID = 93;
const PRODUCT_ID = 1547601;

const FILTER_TEST_CASES = [
  {
    name: 'TC_required_fields_only: seller_id + products (product_id + category_ids), old-bug category_ids',
    requestBody: {
      seller_id: SELLER_ID,
      products: [{ product_id: PRODUCT_ID, category_ids: [999999], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    // category_ids: [999999] above matches promo #16's condition_cat_list
    // ([999999]) even though #16's condition_item_list is empty -- that's
    // why #16 IS included here but not in most of the other TCs below
    // (whose request bodies use category_ids: []).
    includePositions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16],
    excludePositions: [12, 17, 18],
    catchUpProbe: {
      productOverrides: { category_ids: [999999] },
      label: 'category_ids=[999999] (required_fields_only)',
    },
  },
  {
    // CORRECTED (2026-11-16, found on a real run): the sheet's own literal
    // product_id (999999999999999999, 18 nines) exceeds JS's safe integer
    // range (Number.MAX_SAFE_INTEGER ~9e15) and gets silently rounded to
    // 1e18 by both our test code and the API's own JSON handling -- not a
    // meaningful test value, so swapped for a smaller, still-clearly-fake
    // id. ALSO corrected: a product with zero matching promotions is NOT
    // omitted from data.products entirely (as the sheet's wording "must
    // not have product_id appear at all" suggested) -- it still appears,
    // with an empty promotion_ids array. See expectEmptyPromotionIds.
    name: 'TC_required_fields_only_no_match: nonexistent product_id + category_ids',
    requestBody: {
      seller_id: SELLER_ID,
      products: [{ product_id: 999999999, category_ids: [99999999], is_eligible_for_promotion: 1 }],
    },
    productId: 999999999,
    expectEmptyPromotionIds: true,
  },
  {
    name: 'TC_store_id: seller_id + store_id (nonexistent) + products',
    requestBody: {
      seller_id: SELLER_ID,
      store_id: 999999999,
      products: [{ product_id: PRODUCT_ID, category_ids: [], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    // CORRECTED (2026-11-19, per Fuji's confirmation): an earlier comment
    // here claimed store_id excludes #13/#14 (promos restricted by
    // shipping_method_id) in addition to #15 (whose own exclude_store_id
    // matches this value directly). Two separate real runs now show
    // #13/#14 genuinely present in the response when store_id is set --
    // not indexing lag (lag would make them MISSING, not show up extra;
    // the dedicated catchUpProbe below also uses baseline positions #1-11,
    // deliberately excluding #13/#14, so it can't be masking anything
    // here). The likely explanation: the original "observed" comment was
    // itself written from a run where #13/#14 were still lagging on some
    // OTHER dimension (not store_id) and that lag was misread as a real
    // store_id exclude rule. Only #15 (exclude_store_id: [999999999], an
    // exact, unambiguous match on this TC's own store_id value) has a real
    // reason to be excluded -- #13/#14 have nothing store-related in their
    // setup at all (see setup-promos.js positions 13/14) and are now
    // treated as ordinary includes.
    includePositions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14],
    excludePositions: [12, 15, 16, 17, 18],
    catchUpProbe: { extraFields: { store_id: 999999999 }, label: 'store_id' },
  },
  {
    name: 'TC_start_date_before: seller_id + start_date_before + products',
    requestBody: {
      seller_id: SELLER_ID,
      start_date_before: '20260220235959',
      products: [{ product_id: PRODUCT_ID, category_ids: [], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    // The service includes #3 when its start_date equals the threshold;
    // #5/#6/#13 start after the threshold and are excluded. Poll this
    // date-filter dimension because its index can lag independently.
    includePositions: [1, 2, 3, 4, 7, 8, 9, 10, 11, 14, 15],
    excludePositions: [5, 6, 12, 13, 16, 17, 18],
    catchUpProbe: {
      extraFields: { start_date_before: '20260220235959' },
      label: 'start_date_before',
    },
  },
  {
    // CORRECTED (see file header): sheet's expected list was identical to
    // TC_start_date_before's, which wrongly excludes #5/#6/#13. Every
    // promo's end_date is "today" (long after Feb 27, 2026), so this
    // filter alone shouldn't exclude anyone that the baseline wouldn't.
    // catchUpProbe (see file header): end_date is rewritten by the
    // mid-point UPDATE and can lag independently of the general probe.
    name: 'TC_end_date_after: seller_id + end_date_after + products',
    requestBody: {
      seller_id: SELLER_ID,
      end_date_after: '20260227235959',
      products: [{ product_id: PRODUCT_ID, category_ids: [], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    includePositions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15],
    excludePositions: [12, 16, 17, 18],
    catchUpProbe: { extraFields: { end_date_after: '20260227235959' }, label: 'end_date_after' },
  },
  {
    // CORRECTED (see file header): #12 (is_active: false) should appear
    // only when include_inactive_promotion=1.
    name: 'TC_include_inactive_promotion_1: seller_id + include_inactive_promotion=1 + products',
    requestBody: {
      seller_id: SELLER_ID,
      include_inactive_promotion: 1,
      products: [{ product_id: PRODUCT_ID, category_ids: [], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    includePositions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    excludePositions: [16, 17, 18],
    catchUpProbe: {
      extraFields: { include_inactive_promotion: 1 },
      label: 'include_inactive_promotion=1',
    },
  },
  {
    name: 'TC_include_inactive_promotion_0: seller_id + include_inactive_promotion=0 + products',
    requestBody: {
      seller_id: SELLER_ID,
      include_inactive_promotion: 0,
      products: [{ product_id: PRODUCT_ID, category_ids: [], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    includePositions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15],
    excludePositions: [12, 16, 17, 18],
  },
  {
    // AZP-15476 known bug, CORRECTED (see file header): a run with the
    // dedicated catchUpProbe below confirmed the shipping_method_id=1
    // filter path was already caught up (baseline #13 present on the
    // very first probe attempt) and #17 was still genuinely absent -- a
    // clean, isolated result, not indexing lag. #17 now joins #18 as
    // correctly excluded.
    name: 'TC_shipping_method_1: seller_id + shipping_method_id=1 + products',
    requestBody: {
      seller_id: SELLER_ID,
      shipping_method_id: 1,
      products: [{ product_id: PRODUCT_ID, category_ids: [], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    includePositions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15],
    excludePositions: [12, 14, 16, 17, 18],
    catchUpProbe: { extraFields: { shipping_method_id: 1 }, label: 'shipping_method_id=1' },
  },
  {
    // Symmetric case: #18 stays excluded, and (per the correction above)
    // #17 is excluded here too -- the AZP-15476 bug no longer manifests
    // for either shipping_method_id value on this environment. Same
    // dedicated catch-up probe, keyed off baseline position #14 (the
    // shipping_method_id=2 equivalent of #13 above).
    name: 'TC_shipping_method_2: seller_id + shipping_method_id=2 + products',
    requestBody: {
      seller_id: SELLER_ID,
      shipping_method_id: 2,
      products: [{ product_id: PRODUCT_ID, category_ids: [], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    includePositions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14, 15],
    excludePositions: [12, 13, 16, 17, 18],
    catchUpProbe: { extraFields: { shipping_method_id: 2 }, label: 'shipping_method_id=2' },
  },
  {
    // New (see file header): shipping_method_id=1 combined with a
    // category_ids that genuinely matches -- #17 shows up here for a
    // normal, non-buggy reason (plain category match), and #18 must
    // stay excluded despite its category also matching, because its own
    // shipping_method_id ([2]) doesn't match the request's (1).
    name: 'TC_shipping_method_with_category_match: seller_id + shipping_method_id=1 + category_ids matches a real promo + products',
    requestBody: {
      seller_id: SELLER_ID,
      shipping_method_id: 1,
      products: [{ product_id: PRODUCT_ID, category_ids: [1547601], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    includePositions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17],
    excludePositions: [12, 14, 16, 18],
    catchUpProbe: { extraFields: { shipping_method_id: 1 }, productOverrides: { category_ids: [1547601] }, label: 'shipping_method_id=1 (category-match TC)' },
  },
  {
    name: 'TC_promotion_template_point: seller_id + promotion_template=[BUY_X_TO_PRICE_GET_POINT] + products',
    requestBody: {
      seller_id: SELLER_ID,
      promotion_template: ['BUY_X_TO_PRICE_GET_POINT'],
      products: [{ product_id: PRODUCT_ID, category_ids: [], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    includePositions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 14, 15],
    excludePositions: [11, 12, 16, 17, 18],
    catchUpProbe: {
      extraFields: { promotion_template: ['BUY_X_TO_PRICE_GET_POINT'] },
      label: 'promotion_template=POINT',
    },
  },
  {
    name: 'TC_promotion_template_stamp: seller_id + promotion_template=[BUY_X_TO_PRICE_GET_STAMP] + products',
    requestBody: {
      seller_id: SELLER_ID,
      promotion_template: ['BUY_X_TO_PRICE_GET_STAMP'],
      products: [{ product_id: PRODUCT_ID, category_ids: [], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    includePositions: [11],
    excludePositions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18],
    catchUpProbe: {
      extraFields: { promotion_template: ['BUY_X_TO_PRICE_GET_STAMP'] },
      label: 'promotion_template=STAMP',
    },
  },
  {
    name: 'TC_promotion_template_both: seller_id + promotion_template=[POINT, STAMP] + products',
    requestBody: {
      seller_id: SELLER_ID,
      promotion_template: ['BUY_X_TO_PRICE_GET_POINT', 'BUY_X_TO_PRICE_GET_STAMP'],
      products: [{ product_id: PRODUCT_ID, category_ids: [], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    includePositions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15],
    excludePositions: [12, 16, 17, 18],
    catchUpProbe: {
      extraFields: { promotion_template: ['BUY_X_TO_PRICE_GET_POINT', 'BUY_X_TO_PRICE_GET_STAMP'] },
      label: 'promotion_template=POINT+STAMP',
    },
  },
  {
    name: 'TC_start_date_before_and_end_date_after: both date filters combined',
    requestBody: {
      seller_id: SELLER_ID,
      start_date_before: '20260220235959',
      end_date_after: '20260220235959',
      products: [{ product_id: PRODUCT_ID, category_ids: [], is_eligible_for_promotion: 1 }],
    },
    productId: PRODUCT_ID,
    // end_date_after=Feb20 doesn't discriminate (same reasoning as
    // TC_end_date_after above), so this should equal TC_start_date_before's
    // result exactly. catchUpProbe added defensively (see file
    // header) since this TC also filters on end_date_after.
    includePositions: [1, 2, 3, 4, 7, 8, 9, 10, 11, 14, 15],
    excludePositions: [5, 6, 12, 13, 16, 17, 18],
    catchUpProbe: {
      extraFields: { start_date_before: '20260220235959', end_date_after: '20260220235959' },
      label: 'start_date_before+end_date_after',
    },
  },
];

module.exports = { SELLER_ID, PRODUCT_ID, FILTER_TEST_CASES };
