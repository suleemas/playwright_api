const USO_FILTERS_DATA = {
  statusActive: { filter: { status: 'ACTIVE' } },
  statusTooLong: { filter: { status: 'THIS_IS_TOO_LONG' } },
  sellerIdValid: { filter: { seller_id: 1 } },
  sellerIdBelowMin: { filter: { seller_id: 0 } },
  sellerIdAboveMaxUint64: { filter: { seller_id: 99999999999999999999 } },
  // Values updated 2026-10-30 (real run, via Fuji): 10 and 400 never
  // matched any real product returned by PRODUCT_IDS.WITH_VECTOR's own
  // vector search -- 3 and 25 are both confirmed real category_ids on
  // that result set.
  categoryIdsOr: { filter: { category_ids: [3, 25] } },
  categoryIdsNegative: { filter: { category_ids: [-400] } },
  categoryIdsTooMany: { filter: { category_ids: Array.from({ length: 301 }, (_, i) => i + 1) } },
  categoryIdsNotArray: { filter: { category_ids: 1 } },
  minScoreZero: { filter: { min_score: 0 } },
  minScoreHundred: { filter: { min_score: 100 } },
  minScoreAboveMax: { filter: { min_score: -70 } },
  combinedFilters: {
    name: 'นม',
    description: 'นมสดพาสเจอร์ไรส์ กล่อง 200ml',
    filter: {
      status: 'ACTIVE',
      seller_id: 1,
      category_ids: [1, 2],
      min_score: 10,
      brand_ids: [4],
      is_all_products: 0,
    },
  },
  // WITH_VECTOR products ignore name/description entirely (search is driven by
  // the product's own vector), so a nonsense keyword alone can't force zero
  // matches here. min_score: 100 is the max possible threshold instead --
  // matching the same 'no result' strategy used in search-image's filters.js.
  noMatchKeyword: { name: 'zzznonexistentproduct000', filter: { min_score: 100 } },

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below ---

  // filter.seller_id must be a JSON integer; a quoted ("1") or non-integer
  // (1.5) number is rejected the same way an out-of-range value is.
  sellerIdString: { filter: { seller_id: '1' } },
  sellerIdNonInteger: { filter: { seller_id: 1.5 } },

  // filter.min_score is rounded to 2 decimal places before the 0..100 range
  // check -- 100.01 still exceeds the max after rounding. (Exact message not
  // separately confirmed on dev for this endpoint -- see the soft check in
  // the test.)
  minScoreRoundingAboveMax: { filter: { min_score: 100.01 } },

  // Only filter.min_score is read; a top-level (outside filter) min_score is
  // ignored entirely, even when its value would be out of range inside filter.
  minScoreTopLevelIgnored: { name: 'นมเมจิ', min_score: 999 },
};

// Raw-JSON-text counterpart for a category_ids value above int64 max
// (9223372036854775807) -- JSON.stringify on a JS number this large loses
// precision, so the literal is sent as raw text instead (see
// commons/uso/search-product-id/api-client.js#searchProductIdRaw).
const USO_FILTERS_RAW_DATA = {
  categoryIdsAboveMaxInt64: '{"filter":{"category_ids":[9223372036854775808]}}',
};

module.exports = { USO_FILTERS_DATA, USO_FILTERS_RAW_DATA };
