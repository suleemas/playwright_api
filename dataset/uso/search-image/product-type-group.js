// Test data for the new filter.product_type_ids / filter.product_group_ids
// fields (AZP-21747-followup, source: USO_ProductType_ProductGroup_Test_Cases).
//
// FIELD VALUES confirmed 2026-10-31 (real run, via Fuji, CSV
// results-dev-2026-10-31T02-09-26-134Z.csv): VALID_IMAGE_PATH's result set
// shows product_type_id values 1, 4, and 5 (1 is overwhelmingly common, 4
// and 5 are rarer but real), and product_group_ids values 1 and 2 (1 is
// overwhelmingly common -- 1598 occurrences; 2 only appeared twice, on
// product_id 255407, always paired with product_type_id=1). The confirmed
// type/group co-occurrences seen were (1,[1]), (1,[2]), (4,[1]), (5,[1]) --
// no product was seen with type=4 or type=5 together with group=2. The old
// placeholder values 5/7 (type) and 5/7 (group) never matched anything,
// causing TC_64/65/66/70 to fail (0 products) or TC_59/60 to vacuously pass
// (only the confirmed value 5 was actually being exercised; 7 never existed).
const { IMAGE_PATHS } = require('./image-paths');
const P = IMAGE_PATHS.VALID_IMAGE_PATH;

const USO_PRODUCT_TYPE_GROUP_DATA = {
  productTypeSingle: { image_path: P, filter: { status: 'ACTIVE', product_type_ids: [5] } },
  // HISTORY (TC_59/60/61, product_type_ids OR test):
  //   [5,7] (original placeholder) -> [1,5] (both confirmed real against
  //   VALID_IMAGE_PATH, but 5 ranked below the default top-20 once
  //   competing with type=1) -> [1,2] (2 never observed -- unconfirmed) ->
  //   [1,3] (3 also never confirmed) -> back to [1,5] (2026-10-31, per
  //   explicit instruction), now against TEST_WORTHY_IMAGE_PATH instead of
  //   VALID_IMAGE_PATH/MILK_GLASS_IMAGE_PATH. 5 IS confirmed real overall
  //   (TC_58 proves it against VALID_IMAGE_PATH), but whether this
  //   DIFFERENT image's neighborhood ranks a type=5 match within the
  //   limit=1000 window has NOT been confirmed -- needs a real run.
  productTypeMulti: {
    image_path: IMAGE_PATHS.TEST_WORTHY_IMAGE_PATH,
    filter: { status: 'ACTIVE', product_type_ids: [1, 5] },
  },
  // Same filter as productTypeMulti, but with limit raised to 1000 (the
  // server's hard max) -- used by TC_60 only, since type=5 is rare and may
  // need the larger window to surface (as it did against VALID_IMAGE_PATH).
  productTypeMultiLimit1000: {
    image_path: IMAGE_PATHS.TEST_WORTHY_IMAGE_PATH,
    filter: { status: 'ACTIVE', product_type_ids: [1, 5] },
    limit: 1000,
  },
  productTypeEmpty: { image_path: P, filter: { status: 'ACTIVE', product_type_ids: [] } },

  productGroupSingle: { image_path: P, filter: { status: 'ACTIVE', product_group_ids: [1] } },
  productGroupMulti: { image_path: P, filter: { status: 'ACTIVE', product_group_ids: [1, 2] } },
  // Same filter as productGroupMulti, but with limit raised to 1000 -- used
  // by TC_66 only (2026-10-31), for the same ranking-cutoff reason as
  // productTypeMultiLimit1000 above (group=1 dominates, group=2 is rare).
  // UPDATE 2026-10-31 (per explicit instruction): switched to
  // MILK_GLASS_IMAGE_PATH -- VALID_IMAGE_PATH's own neighborhood never
  // ranked group=2 within the top 1000 (the server's hard max) once
  // group=1 (overwhelmingly common there) was also in the OR pool. NOT yet
  // confirmed whether Milk_glass.jpg's neighborhood does any better --
  // check the next real run.
  productGroupMultiLimit1000: {
    image_path: IMAGE_PATHS.MILK_GLASS_IMAGE_PATH,
    filter: { status: 'ACTIVE', product_group_ids: [1, 2] },
    limit: 1000,
  },
  productGroupEmpty: { image_path: P, filter: { status: 'ACTIVE', product_group_ids: [] } },

  // Both singular values are confirmed to actually co-occur on the same
  // product (type=1 AND group=1 together -- the dominant combination, 1598
  // occurrences), unlike productTypeMulti/productGroupMulti above which use
  // two values each that were never confirmed to co-occur with each other.
  combinedBothFilters: {
    image_path: P,
    filter: { status: 'ACTIVE', product_type_ids: [1], product_group_ids: [1] },
  },

  // No product_type_ids/product_group_ids filter at all -- plain query, used
  // to check that the *response* omits these keys for products that were
  // never backfilled with them (rather than defaulting to 0 / []).
  plainQueryNoTypeGroupFilter: { image_path: P, filter: { status: 'ACTIVE' } },

  productTypeNotArray: { image_path: P, filter: { status: 'ACTIVE', product_type_ids: 5 } },
  productTypeTooMany: {
    image_path: P,
    filter: { status: 'ACTIVE', product_type_ids: Array.from({ length: 301 }, (_, i) => i) },
  },
  productTypeNegative: { image_path: P, filter: { status: 'ACTIVE', product_type_ids: [-5, 7] } },

  productGroupNotArray: { image_path: P, filter: { status: 'ACTIVE', product_group_ids: 5 } },
  productGroupTooMany: {
    image_path: P,
    filter: { status: 'ACTIVE', product_group_ids: Array.from({ length: 301 }, (_, i) => i) },
  },
  productGroupNegative: { image_path: P, filter: { status: 'ACTIVE', product_group_ids: [-5, 7] } },

  // CONFIRMED BUG (dev: Theeradon Dangtago, Slack 2026-10-28): the live API
  // currently accepts a string element (e.g. "1") inside product_type_ids /
  // product_group_ids instead of rejecting it with 400 -- it should be
  // rejected the same way a non-array or a negative/overflow value is.
  // Dev is actively fixing this; these two cases assert the CORRECT expected
  // behaviour and are expected to FAIL against the live API until the fix
  // ships. Do NOT relax them to match the current buggy behaviour.
  productTypeStringElement: { image_path: P, filter: { status: 'ACTIVE', product_type_ids: ['1'] } },
  productGroupStringElement: { image_path: P, filter: { status: 'ACTIVE', product_group_ids: ['1'] } },
};

const USO_PRODUCT_TYPE_GROUP_RAW_DATA = {
  // Same fix as search-text -- see that dataset file for the full explanation.
  productTypeOverflow: `{"image_path":"${P}","filter":{"status":"ACTIVE","product_type_ids":[9223372036854775808]}}`,
  productGroupOverflow: `{"image_path":"${P}","filter":{"status":"ACTIVE","product_group_ids":[9223372036854775808]}}`,
};

module.exports = { USO_PRODUCT_TYPE_GROUP_DATA, USO_PRODUCT_TYPE_GROUP_RAW_DATA };
