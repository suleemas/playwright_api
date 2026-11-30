const { IMAGE_PATHS } = require('./image-paths');
const P = IMAGE_PATHS.VALID_IMAGE_PATH;

const USO_FILTERS_DATA = {
  statusActive: { image_path: P, filter: { status: 'ACTIVE' } },
  statusTooLong: { image_path: P, filter: { status: 'THIS_IS_TOO_LONG' } },
  sellerIdValid: { image_path: P, filter: { seller_id: 2 } },
  sellerIdBelowMin: { image_path: P, filter: { seller_id: 0 } },
  sellerIdAboveMaxUint64: { image_path: P, filter: { seller_id: 99999999999999999999 } },
  categoryIdsValid: { image_path: P, filter: { category_ids: [2187] } },
  categoryIdsNotArray: { image_path: P, filter: { category_ids: 1 } },
  categoryIdsNegative: { image_path: P, filter: { category_ids: [-1, 2] } },
  categoryIdsTooMany: { image_path: P, filter: { category_ids: Array.from({ length: 301 }, (_, i) => i + 1) } },
  minScoreZero: { image_path: P, filter: { min_score: 0 } },
  minScoreHundred: { image_path: P, filter: { min_score: 100 } },
  minScoreAboveMax: { image_path: P, filter: { min_score: 101 } },
  combinedFilters: {
    image_path: P,
    filter: {
      status: 'ACTIVE',
      seller_id: 2,
      category_ids: [2187, 2188],
      min_score: 10,
      is_all_products: 0,
    },
  },
  noMatch: { image_path: P, filter: { min_score: 100 } },
  sortOrder: { image_path: P, limit: 10 },

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below ---

  // filter.seller_id must be a JSON integer; a quoted ("1") or non-integer
  // (1.5) number is rejected the same way an out-of-range value is.
  sellerIdString: { image_path: P, filter: { seller_id: '1' } },
  sellerIdNonInteger: { image_path: P, filter: { seller_id: 1.5 } },

  // filter.min_score is rounded to 2 decimal places before the 0..100 range
  // check -- 100.01 still exceeds the max after rounding. (Exact message not
  // separately confirmed on dev for this endpoint -- see the soft check in
  // the test.)
  minScoreRoundingAboveMax: { image_path: P, filter: { min_score: 100.01 } },

  // Only filter.min_score is read; a top-level (outside filter) min_score is
  // ignored entirely, even when its value would be out of range inside filter.
  minScoreTopLevelIgnored: { image_path: P, min_score: 999 },
};

// Raw-JSON-text counterpart for a category_ids value above int64 max
// (9223372036854775807) -- JSON.stringify on a JS number this large loses
// precision, so the literal is sent as raw text instead (see
// commons/uso/search-image/api-client.js#searchImageRaw).
const USO_FILTERS_RAW_DATA = {
  categoryIdsAboveMaxInt64: `{"image_path":"${P}","filter":{"category_ids":[9223372036854775808]}}`,
};

module.exports = { USO_FILTERS_DATA, USO_FILTERS_RAW_DATA };
