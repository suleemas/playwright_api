// FIELD VALUES confirmed 2026-10-30 (real run, via Fuji): brand_ids 4 and
// 888 never matched any real product for keyword 'นม' (0 results). Real
// confirmed brand_ids for this keyword, found in the same live run: 23, 103,
// 130 (from the brandIdsMaxBoundary/1..300 sweep) and 610, 630, 1052 (from a
// category_ids=[1,2]-filtered subset). brandIdsSingle/Multiple below use 23
// and 103 -- both independently confirmed present.
const USO_BRAND_DATA = {
  brandIdsEmpty: { keyword: 'นม', filter: { status: 'ACTIVE', brand_ids: [] } },
  brandIdsSingle: { keyword: 'นม', filter: { status: 'ACTIVE', brand_ids: [23] } },
  brandIdsMultiple: { keyword: 'นม', filter: { status: 'ACTIVE', brand_ids: [23, 103] } },
  brandIdsNegative: { keyword: 'นม', filter: { status: 'ACTIVE', brand_ids: [-4, 888] } },
  brandIdsTooMany: {
    keyword: 'นม',
    filter: { status: 'ACTIVE', brand_ids: Array.from({ length: 301 }, (_, i) => i + 1) },
  },
  brandIdsMaxBoundary: {
    keyword: 'นม',
    filter: { status: 'ACTIVE', brand_ids: Array.from({ length: 300 }, (_, i) => i + 1) },
  },
  brandIdsNotArray: { keyword: 'นม', filter: { status: 'ACTIVE', brand_ids: -4 } },
};

// Raw-JSON-text counterpart for a brand_ids value above int64 max
// (9223372036854775807) -- JSON.stringify on a JS number this large loses
// precision, so the literal is sent as raw text instead (see
// commons/uso/search-text/api-client.js#searchTextRaw).
const USO_BRAND_RAW_DATA = {
  brandIdsAboveMaxInt64: '{"keyword":"นม","filter":{"status":"ACTIVE","brand_ids":[9223372036854775808]}}',
};

module.exports = { USO_BRAND_DATA, USO_BRAND_RAW_DATA };
