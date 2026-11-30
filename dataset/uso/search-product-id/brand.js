const combined = (brandIds) => ({
  name: 'นม',
  description: 'นมสดพาสเจอร์ไรส์ กล่อง 200ml',
  offset: 900,
  limit: 100,
  filter: {
    min_score: 70,
    brand_ids: brandIds,
  },
});

const USO_BRAND_DATA = {
  brandIdsEmpty: combined([]),
  brandIdsSingle: combined([0]),
  brandIdsMultiple: combined([0, 888]),
  brandIdsNegative: combined([-4, 888]),
  brandIdsTooMany: combined(Array.from({ length: 301 }, (_, i) => i + 1)),
  brandIdsMaxBoundary: combined(Array.from({ length: 300 }, (_, i) => i + 1)),
  brandIdsNotArray: combined(0),
};

// Raw-JSON-text counterpart for a brand_ids value above int64 max
// (9223372036854775807) -- JSON.stringify on a JS number this large loses
// precision, so the literal is sent as raw text instead (see
// commons/uso/search-product-id/api-client.js#searchProductIdRaw).
const USO_BRAND_RAW_DATA = {
  brandIdsAboveMaxInt64: '{"filter":{"min_score":70,"brand_ids":[9223372036854775808]}}',
};

module.exports = { USO_BRAND_DATA, USO_BRAND_RAW_DATA };
