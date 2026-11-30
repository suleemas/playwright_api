// Test data for the new filter.product_type_ids / filter.product_group_ids
// fields (AZP-20599-followup, source: USO_ProductType_ProductGroup_Test_Cases).
//
// IMPORTANT -- see the identical note in dataset/uso/search-text/product-type-group.js:
// these "Success" cases are not backed by a recorded real response, only a
// prose description of the desired behaviour. Every entry here omits
// name/description, so (per basic.js / PRODUCT_IDS.WITH_VECTOR) the search is
// driven by that product_id's own vector -- whether its result set actually
// contains products backfilled with product_type_id=5/7/9 or
// product_group_ids overlapping [5,6]/[6,7]/[1,2] depends on the live catalog
// and has not been confirmed. Confirm with dev/QA before trusting a pass here.
// FIELD VALUES confirmed 2026-10-30 (real run, via Fuji): PRODUCT_IDS.WITH_VECTOR's
// own-vector search only ever returns product_type_id=1 and
// product_group_ids=[1] across every recorded response in this run (e.g.
// product_id 12) -- no second value for either field has been observed.
//
// productTypeSingle/productGroupSingle and combinedBothFilters below use
// this confirmed value (1). productTypeMulti/productGroupMulti were set to
// [1, 2] per explicit instruction (same approach as search-text) -- but 2 is
// NOT confirmed for either field, only borrowed for the "IN semantics across
// 2 values" shape. TC_58/TC_64 (first value) are genuinely exercised by
// value 1; TC_59/TC_65 (second value) carry a forced check requiring a
// product with the value 2 specifically, which will FAIL until a real
// second product_type_id/product_group_ids value is confirmed with dev --
// do not relax those checks to make them pass.
const USO_PRODUCT_TYPE_GROUP_DATA = {
  productTypeSingle: { filter: { status: 'ACTIVE', product_type_ids: [1] } },
  productTypeMulti: { filter: { status: 'ACTIVE', product_type_ids: [1, 2] } },
  productTypeEmpty: { filter: { status: 'ACTIVE', product_type_ids: [] } },

  productGroupSingle: { filter: { status: 'ACTIVE', product_group_ids: [1] } },
  productGroupMulti: { filter: { status: 'ACTIVE', product_group_ids: [1, 2] } },
  // Same filter as productGroupMulti, but with limit raised to 1000 --
  // used by TC_65 only (per explicit instruction 2026-10-30), to give the
  // forced check for product_group_ids containing 2 the best chance of
  // finding a match across a larger page of results.
  productGroupMultiLimit1000: { filter: { status: 'ACTIVE', product_group_ids: [1, 2] }, limit: 1000 },
  productGroupEmpty: { filter: { status: 'ACTIVE', product_group_ids: [] } },

  combinedBothFilters: {
    filter: { status: 'ACTIVE', product_type_ids: [1], product_group_ids: [1] },
  },

  // No product_type_ids/product_group_ids filter at all -- plain query, used
  // to check that the *response* omits these keys for products that were
  // never backfilled with them (rather than defaulting to 0 / []).
  plainQueryNoTypeGroupFilter: { filter: { status: 'ACTIVE' } },

  productTypeNotArray: { filter: { status: 'ACTIVE', product_type_ids: 5 } },
  productTypeTooMany: {
    filter: { status: 'ACTIVE', product_type_ids: Array.from({ length: 301 }, (_, i) => i) },
  },
  productTypeNegative: { filter: { status: 'ACTIVE', product_type_ids: [-5, 7] } },

  productGroupNotArray: { filter: { status: 'ACTIVE', product_group_ids: 5 } },
  productGroupTooMany: {
    filter: { status: 'ACTIVE', product_group_ids: Array.from({ length: 301 }, (_, i) => i) },
  },
  productGroupNegative: { filter: { status: 'ACTIVE', product_group_ids: [-5, 7] } },

  // CONFIRMED BUG (dev: Theeradon Dangtago, Slack 2026-10-28): the live API
  // currently accepts a string element (e.g. "1") inside product_type_ids /
  // product_group_ids instead of rejecting it with 400 -- it should be
  // rejected the same way a non-array or a negative/overflow value is.
  // Dev is actively fixing this; these two cases assert the CORRECT expected
  // behaviour and are expected to FAIL against the live API until the fix
  // ships. Do NOT relax them to match the current buggy behaviour.
  productTypeStringElement: { filter: { status: 'ACTIVE', product_type_ids: ['1'] } },
  productGroupStringElement: { filter: { status: 'ACTIVE', product_group_ids: ['1'] } },
};

const USO_PRODUCT_TYPE_GROUP_RAW_DATA = {
  // Same fix as search-text -- see that dataset file for the full explanation.
  productTypeOverflow: '{"filter":{"status":"ACTIVE","product_type_ids":[9223372036854775808]}}',
  productGroupOverflow: '{"filter":{"status":"ACTIVE","product_group_ids":[9223372036854775808]}}',
};

module.exports = { USO_PRODUCT_TYPE_GROUP_DATA, USO_PRODUCT_TYPE_GROUP_RAW_DATA };
