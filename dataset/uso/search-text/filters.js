const USO_FILTERS_DATA = {
  statusActive: { keyword: 'นม', filter: { status: 'ACTIVE' } },
  statusTooLong: { keyword: 'นม', filter: { status: 'THIS_IS_TOO_LONG' } },
  sellerIdValid: { keyword: 'นม', filter: { seller_id: 2 } },
  sellerIdBelowMin: { keyword: 'นม', filter: { seller_id: 0 } },
  sellerIdAboveMaxUint64: { keyword: 'นม', filter: { seller_id: 99999999999999999999 } },
  categoryIdsOr: { keyword: 'นม', filter: { category_ids: [1, 2] } },
  categoryIdsNegative: { keyword: 'นม', filter: { category_ids: [-1, 2] } },
  categoryIdsTooMany: { keyword: 'นม', filter: { category_ids: Array.from({ length: 301 }, (_, i) => i + 1) } },
  minScoreZero: { keyword: 'นม', filter: { min_score: 0 } },
  minScoreHundred: { keyword: 'นม', filter: { min_score: 100 } },
  minScoreAboveMax: { keyword: 'นม', filter: { min_score: 101 } },
  combinedFilters: {
    keyword: 'นม',
    filter: {
      status: 'ACTIVE',
      seller_id: 2,
      category_ids: [1, 2],
      min_score: 10,
      brand_ids: [4],
      is_all_products: 0,
    },
  },
  noMatchKeyword: { keyword: 'zzznonexistentproduct000', filter: { min_score: 90 } },
  keywordTooLong: { keyword: 'ก'.repeat(501) },
  categoryIdsNotArray: { keyword: 'นม', filter: { category_ids: 1 } },

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below ---

  // filter.seller_id must be a JSON integer; a quoted ("1") or non-integer
  // (1.5) number is rejected the same way an out-of-range value is.
  sellerIdString: { keyword: 'นม', filter: { seller_id: '1' } },
  sellerIdNonInteger: { keyword: 'นม', filter: { seller_id: 1.5 } },

  // filter.min_score is rounded to 2 decimal places before the 0..100 range
  // check -- 100.01 still exceeds the max after rounding. Exact message
  // confirmed from the spec's own example scenario.
  minScoreRoundingAboveMax: { keyword: 'นม', filter: { min_score: 100.01 } },

  // Only filter.min_score is read; a top-level (outside filter) min_score is
  // ignored entirely, even when its value would be out of range inside filter.
  minScoreTopLevelIgnored: { keyword: 'นม', min_score: 999 },

  // filter.category_ids / filter.brand_ids values must stay within
  // 0..9223372036854775807 (int64 max). The literal below is sent as raw JSON
  // text (see USO_FILTERS_RAW_DATA) because JSON.stringify on a JS number this
  // large loses precision and would silently re-encode it as something else.
};

// Raw-JSON-text counterparts for cases a JS object literal can't express
// exactly (see commons/uso/search-text/api-client.js#searchTextRaw).
const USO_FILTERS_RAW_DATA = {
  categoryIdsAboveMaxInt64: '{"keyword":"นม","filter":{"category_ids":[9223372036854775808]}}',
};

module.exports = { USO_FILTERS_DATA, USO_FILTERS_RAW_DATA };
