const { IMAGE_PATHS } = require('./image-paths');
const P = IMAGE_PATHS.VALID_IMAGE_PATH;

// FIELD VALUES confirmed 2026-10-31 (real run, via Fuji; re-checked and
// CORRECTED same day after the first pass used a contaminated value -- see
// below). Restricting strictly to responses whose request used
// VALID_IMAGE_PATH (the first pass accidentally included brand_ids seen
// under OTHER image paths in the suite, e.g. the JPG/PNG/WEBP samples in
// TC_32, which falsely suggested brand_ids=11 was real for THIS image --
// it never actually is, which is why TC_46 kept returning 0 products even
// after the first "fix"), VALID_IMAGE_PATH's own result set only ever shows
// brand_ids 0 (near-universal, 1781 occurrences) and 39 (2 occurrences,
// product_id 299052). There is no second non-zero brand value confirmed for
// this image, so brandIdsMultiple below uses the confirmed pair [0, 39] --
// both real for this image, just unequal in frequency.
//
// brandIdsMultiple switched to MILK_GLASS_IMAGE_PATH (2026-10-31, per
// explicit instruction): even at limit=1000 (the server's hard max),
// VALID_IMAGE_PATH's own neighborhood never ranked brand=39 within reach
// once brand=0 was also in the OR pool (confirmed by a real run). Using a
// different anchor image in the hope its neighborhood ranks brand=39
// higher -- NOT yet confirmed with a real run, check again after the next
// one. limit stays at 1000 either way, since brand=0 still dominates.
const USO_BRAND_DATA = {
  brandIdsEmpty: { image_path: P, filter: { status: 'ACTIVE', brand_ids: [] } },
  brandIdsSingle: { image_path: P, filter: { status: 'ACTIVE', brand_ids: [39] } },
  brandIdsMultiple: {
    image_path: IMAGE_PATHS.MILK_GLASS_IMAGE_PATH,
    filter: { status: 'ACTIVE', brand_ids: [0, 39] },
    limit: 1000,
  },
  brandIdsNegative: { image_path: P, filter: { status: 'ACTIVE', brand_ids: [-4, 888] } },
  brandIdsTooMany: {
    image_path: P,
    filter: { status: 'ACTIVE', brand_ids: Array.from({ length: 301 }, (_, i) => i + 1) },
  },
  brandIdsMaxBoundary: {
    image_path: P,
    filter: { status: 'ACTIVE', brand_ids: Array.from({ length: 300 }, (_, i) => i + 1) },
  },
  brandIdsNotArray: { image_path: P, filter: { status: 'ACTIVE', brand_ids: '4' } },
};

// Raw-JSON-text counterpart for a brand_ids value above int64 max
// (9223372036854775807) -- JSON.stringify on a JS number this large loses
// precision, so the literal is sent as raw text instead (see
// commons/uso/search-image/api-client.js#searchImageRaw).
const USO_BRAND_RAW_DATA = {
  brandIdsAboveMaxInt64: `{"image_path":"${P}","filter":{"status":"ACTIVE","brand_ids":[9223372036854775808]}}`,
};

module.exports = { USO_BRAND_DATA, USO_BRAND_RAW_DATA };
