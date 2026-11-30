// Test data for the new filter.product_type_ids / filter.product_group_ids
// fields (AZP-20972-followup, source: USO_ProductType_ProductGroup_Test_Cases).
//
// IMPORTANT -- these "Success" cases are NOT backed by a recorded real
// response the way most of the rest of this suite is. The source sheet only
// describes the desired behaviour in prose ("using a product with
// product_type_id=5", "using a product with product_group_ids=[5,6]", etc.)
// without giving an actual product_id/keyword known to produce that data.
// The keyword below ('นม') is reused from the rest of this suite's happy-path
// tests; whether it actually returns products carrying product_type_id=5/7/9
// or product_group_ids overlapping [5,6]/[6,7]/[1,2] depends entirely on
// whatever has been backfilled in the live catalog. If none of the returned
// products carry these fields at all, the eachProduct checks in the spec
// file simply won't run against anything meaningful (0 iterations is not a
// failure) -- confirm with dev/QA that this keyword's result set actually
// includes backfilled product_type_id/product_group_ids values before
// trusting a pass here. See the spec file's header comment for more detail.
// FIELD VALUES confirmed 2026-10-30 (real run, via Fuji): the keyword 'นม'
// search only ever returns product_type_id=1 across every recorded response
// in the live catalog (no second value -- e.g. the old placeholder 5/7 --
// has ever been observed). product_group_ids does show two distinct real
// values though: 1 (near-universal / default) and 2 (seen on the subset
// with brand_ids/category_ids filters applied, e.g. product_id 300018 has
// product_type_id=1 AND product_group_ids=[2] together).
//
// productTypeSingle, productGroupSingle/Multi, and combinedBothFilters below
// were updated to these confirmed real values. productTypeMulti was set to
// [1, 2] per explicit instruction, BUT: 2 is NOT a confirmed real
// product_type_id (only 1 has ever been observed) -- it was borrowed from
// the confirmed product_group_ids value. This means TC_49 (matches via the
// first value, 1) is genuinely exercised, but TC_50 (matches via the second
// value, 2) is NOT actually proven -- since every real product carries
// type=1, the IN-filter [1,2] still returns >=1 product and the test passes,
// but for the wrong reason (type=1 satisfying the filter, not type=2
// independently matching anything). Confirm a real product_type_id=2 (or
// any second distinct value) with dev before trusting TC_50's specific
// claim.
const USO_PRODUCT_TYPE_GROUP_DATA = {
  productTypeSingle: { keyword: 'นม', filter: { status: 'ACTIVE', product_type_ids: [1] } },
  productTypeMulti: { keyword: 'นม', filter: { status: 'ACTIVE', product_type_ids: [1, 2] } },
  productTypeEmpty: { keyword: 'นม', filter: { status: 'ACTIVE', product_type_ids: [] } },

  productGroupSingle: { keyword: 'นม', filter: { status: 'ACTIVE', product_group_ids: [2] } },
  productGroupMulti: { keyword: 'นม', filter: { status: 'ACTIVE', product_group_ids: [1, 2] } },
  productGroupEmpty: { keyword: 'นม', filter: { status: 'ACTIVE', product_group_ids: [] } },

  combinedBothFilters: {
    keyword: 'นม',
    filter: { status: 'ACTIVE', product_type_ids: [1], product_group_ids: [2] },
  },

  // No product_type_ids/product_group_ids filter at all -- plain query, used
  // to check that the *response* omits these keys for products that were
  // never backfilled with them (rather than defaulting to 0 / []).
  plainQueryNoTypeGroupFilter: { keyword: 'นม', filter: { status: 'ACTIVE' } },

  productTypeNotArray: { keyword: 'นม', filter: { status: 'ACTIVE', product_type_ids: 5 } },
  productTypeTooMany: {
    keyword: 'นม',
    filter: { status: 'ACTIVE', product_type_ids: Array.from({ length: 301 }, (_, i) => i) },
  },
  productTypeNegative: { keyword: 'นม', filter: { status: 'ACTIVE', product_type_ids: [-5, 7] } },

  productGroupNotArray: { keyword: 'นม', filter: { status: 'ACTIVE', product_group_ids: 5 } },
  productGroupTooMany: {
    keyword: 'นม',
    filter: { status: 'ACTIVE', product_group_ids: Array.from({ length: 301 }, (_, i) => i) },
  },
  productGroupNegative: { keyword: 'นม', filter: { status: 'ACTIVE', product_group_ids: [-5, 7] } },

  // CONFIRMED BUG (dev: Theeradon Dangtago, Slack 2026-10-28): the live API
  // currently accepts a string element (e.g. "1") inside product_type_ids /
  // product_group_ids instead of rejecting it with 400 -- it should be
  // rejected the same way a non-array or a negative/overflow value is.
  // Dev is actively fixing this; these two cases assert the CORRECT expected
  // behaviour and are expected to FAIL against the live API until the fix
  // ships. Do NOT relax them to match the current buggy behaviour.
  productTypeStringElement: { keyword: 'นม', filter: { status: 'ACTIVE', product_type_ids: ['1'] } },
  productGroupStringElement: { keyword: 'นม', filter: { status: 'ACTIVE', product_group_ids: ['1'] } },
};

const USO_PRODUCT_TYPE_GROUP_RAW_DATA = {
  // The old productTypeOverflow/productGroupOverflow values above (99999999999)
  // turned out to be well within the real ceiling once confirmed (int64 max,
  // 9223372036854775807) -- live run 2026-10-29 showed them now PASS (200) rather
  // than reject with 400. Sent as raw JSON text, not a JS object/array literal,
  // because JSON.stringify on a JS number this large loses precision and would
  // silently re-encode it as a different value, which would not actually exceed
  // the real ceiling.
  productTypeOverflow: '{"keyword":"นม","filter":{"status":"ACTIVE","product_type_ids":[9223372036854775808]}}',
  productGroupOverflow: '{"keyword":"นม","filter":{"status":"ACTIVE","product_group_ids":[9223372036854775808]}}',
};

module.exports = { USO_PRODUCT_TYPE_GROUP_DATA, USO_PRODUCT_TYPE_GROUP_RAW_DATA };
