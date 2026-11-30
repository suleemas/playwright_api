const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-image/api-client');
const assertions = require('../../../commons/uso/search-image/assertions');
const { USO_PRODUCT_TYPE_GROUP_DATA, USO_PRODUCT_TYPE_GROUP_RAW_DATA } = require('../../../dataset/uso/search-image/product-type-group');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

// Source: USO_ProductType_ProductGroup_Test_Cases.numbers, "Search Image"
// sheet (TC_58-TC_82), a follow-up to AZP-21747 adding two new array filters:
//   filter.product_type_ids   -- IN semantics against a single product_type_id
//   filter.product_group_ids  -- array-membership OR semantics (shares >=1 id)
// combined with AND when both are supplied together.
//
// IMPORTANT / things that need checking or filling in before trusting these
// results (see dataset/uso/search-image/product-type-group.js for the same
// note in more detail):
//   1. None of the 17 "Success" cases below have a recorded real response --
//      the source sheet only describes the desired behaviour in prose
//      ("using a product with product_type_id=5", etc.) without giving an
//      actual image known to produce that data. IMAGE_PATHS.VALID_IMAGE_PATH
//      is reused from the rest of this suite on the assumption its result
//      set includes such products; if it doesn't, the eachProduct checks
//      below simply iterate 0 times and the test passes vacuously. Confirm
//      with dev/QA before relying on these.
//   2. TC_73/TC_74 (omitted-field checks) specifically need a product that is
//      confirmed to have NO product_type_id / NO product_group_ids backfilled
//      at all -- there is no way to force that from the request, so these
//      two only verify the *shape* is valid whenever the key happens to be
//      present.
//   3. TC_75-TC_82 (validation errors) are all marked "[PROPOSED - pending
//      dev confirmation]" in the source sheet -- asserted with a soft
//      (non-empty-string) message check instead of an exact string. Confirm
//      the exact wording with dev and tighten these once known.
//   4. commons/uso/search-image/assertions.js's expectProductShape was
//      extended to allow product_type_id (number, optional) and
//      product_group_ids (array, optional) as valid product keys -- without
//      this change, every test in this whole suite (not just this file)
//      would start failing the moment the live API returns a product
//      carrying either field. The same change was made in
//      commons/uso/search-text/assertions.js and
//      commons/uso/search-product-id/assertions.js.
test.describe('USO Search Image API - filter.product_type_ids / filter.product_group_ids', () => {
  taggedTest(['regression'])('TC_58: product_type_ids=[5] matches a product with product_type_id=5', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeSingle);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_type_id' in item, 'every returned product should carry product_type_id since the filter is active').toBe(true);
        expect(item.product_type_id, 'product_type_id should be exactly 5').toBe(5);
      },
    });
  });

  taggedTest(['regression'])('TC_59: product_type_ids=[1,5] matches product_type_id=1 (first value in array)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_type_id' in item).toBe(true);
        expect([1, 5], 'product_type_id should be in [1,5] (IN semantics)').toContain(item.product_type_id);
      },
    });

    // Forced check added 2026-10-31: 1 is confirmed real and overwhelmingly
    // common -- require it specifically shows up, not just that the OR
    // filter returns *something*.
    const hasType1 = responseBody.data.products.some((item) => item.product_type_id === 1);
    expect(hasType1, 'at least one returned product must specifically have product_type_id=1').toBe(true);
  });

  taggedTest(['regression'])('TC_60: product_type_ids=[1,5] matches product_type_id=5 (second value in array)', async ({ request }) => {
    // limit raised to 1000 (the server's absolute max -- see TC_08), image
    // is TEST_WORTHY_IMAGE_PATH (2026-10-31, per explicit instruction --
    // see dataset file's header comment for the full history of why:
    // placeholder [5,7] -> [1,5] -> [1,2] -> [1,3] -> back to [1,5]).
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMultiLimit1000);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_type_id' in item).toBe(true);
        expect([1, 5]).toContain(item.product_type_id);
      },
    });

    // CAVEAT (2026-10-31, per explicit instruction: back to checking
    // type=5, now against TEST_WORTHY_IMAGE_PATH instead of
    // VALID_IMAGE_PATH): 5 IS confirmed real overall (TC_58 proves it
    // against VALID_IMAGE_PATH), but whether THIS image's neighborhood
    // ranks a type=5 match within the limit=1000 window has NOT been
    // confirmed -- do not relax this check without checking the next real
    // run first.
    const hasType5 = responseBody.data.products.some((item) => item.product_type_id === 5);
    expect(hasType5, 'at least one returned product must specifically have product_type_id=5').toBe(true);
  });

  taggedTest(['regression'])('TC_61: product_type_ids=[1,5] excludes a product whose product_type_id is not in the list', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect(item.product_type_id, 'no returned product should have product_type_id=9 (not in [1,5])').not.toBe(9);
        expect([1, 5]).toContain(item.product_type_id);
      },
    });
  });

  taggedTest(['regression'])('TC_62: product_type_ids filter excludes a product that has no product_type_id metadata key at all', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect('product_type_id' in item, 'a product with no product_type_id key at all should never pass this filter').toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_63: product_type_ids=[] (empty array) is equivalent to no filter at all', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeEmpty);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_64: product_group_ids=[1] (single value) matches correctly', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupSingle);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_group_ids' in item, 'every returned product should carry product_group_ids since the filter is active').toBe(true);
        expect(item.product_group_ids, 'product_group_ids should include 1').toContain(1);
      },
    });
  });

  taggedTest(['regression'])('TC_65: product_group_ids=[1,2] matches a product sharing element 1 (array-membership OR, multi-value filter)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_group_ids' in item).toBe(true);
        const sharesAny = item.product_group_ids.some((id) => [1, 2].includes(id));
        expect(sharesAny, 'product_group_ids should share at least one element with [1,2]').toBe(true);
      },
    });

    // Forced check added 2026-10-31: 1 is confirmed real and overwhelmingly
    // common (1598 occurrences in the recorded CSV run).
    const hasGroup1 = responseBody.data.products.some((item) => (item.product_group_ids || []).includes(1));
    expect(hasGroup1, 'at least one returned product must specifically have product_group_ids containing 1').toBe(true);
  });

  taggedTest(['regression'])('TC_66: product_group_ids=[1,2] matches a product sharing element 2 (array-membership OR)', async ({ request }) => {
    // limit raised to 1000 (the server's absolute max -- see TC_08):
    // group=2 is confirmed real but rare (2 occurrences) and ranks below
    // the default top-20 cutoff once group=1 (overwhelmingly common)
    // competes in the same pool.
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMultiLimit1000);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        const sharesAny = item.product_group_ids.some((id) => [1, 2].includes(id));
        expect(sharesAny).toBe(true);
      },
    });

    // Forced check added 2026-10-31: 2 is confirmed real but rare (only 2
    // occurrences in the recorded CSV run, both on product_id 255407) --
    // require it specifically shows up, not just that the OR filter returns
    // *something* (which it would even if only the first value, 1, matched).
    //
    // UPDATE 2026-10-31 (per explicit instruction): productGroupMultiLimit1000
    // now points at MILK_GLASS_IMAGE_PATH instead of VALID_IMAGE_PATH, since
    // VALID_IMAGE_PATH's own neighborhood never ranked group=2 within the
    // top 1000 (the server's hard max) once group=1 was in the same OR pool.
    // Whether Milk_glass.jpg does any better is NOT yet confirmed -- check
    // the next real run. If it still fails, do not relax this check without
    // confirming with dev first.
    const hasGroup2 = responseBody.data.products.some((item) => (item.product_group_ids || []).includes(2));
    expect(hasGroup2, 'at least one returned product must specifically have product_group_ids containing 2').toBe(true);
  });

  taggedTest(['regression'])('TC_67: product_group_ids=[1,2] excludes a product with no shared elements', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        const sharesAny = item.product_group_ids.some((id) => [1, 2].includes(id));
        expect(sharesAny, 'a product_group_ids with no shared element (e.g. [3,4]) should never pass this filter').toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_68: product_group_ids=[5,7] excludes a product whose product_group_ids is an empty array', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect(item.product_group_ids.length, 'product_group_ids=[] should never pass this filter').toBeGreaterThan(0);
      },
    });
  });

  taggedTest(['regression'])('TC_69: product_group_ids=[] (empty array) is equivalent to no filter at all', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupEmpty);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_70: product_type_ids + product_group_ids together: both conditions pass (AND)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.combinedBothFilters);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.product_type_id, 'product_type_id should be exactly 1').toBe(1);
        expect(item.product_group_ids, 'product_group_ids should include 1').toContain(1);
      },
    });
  });

  taggedTest(['regression'])('TC_71: product_type_ids + product_group_ids together: product_type fails even though group passes (AND, not OR)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.combinedBothFilters);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect(item.product_type_id, 'a product with product_type_id=9 should be excluded even if its product_group_ids passes').not.toBe(9);
        expect(item.product_type_id).toBe(1);
      },
    });
  });

  taggedTest(['regression'])('TC_72: product_type_ids + product_group_ids together: group fails even though type passes (AND, not OR)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.combinedBothFilters);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        const sharesAny = item.product_group_ids.some((id) => [1].includes(id));
        expect(sharesAny, 'a product with product_group_ids=[3,4] should be excluded even if its product_type_id passes').toBe(true);
      },
    });
  });

  // NOTE: see header comment #2 -- this can only verify the shape, not force
  // the omit-on-absence scenario, without a confirmed fixture.
  taggedTest(['regression'])('TC_73: Response omits product_type_id field (not 0) when the vector has no product_type_id metadata', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.plainQueryNoTypeGroupFilter);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        if ('product_type_id' in item) {
          expect(item.product_type_id, 'product_type_id, when present, should be a real value, not a 0 placeholder').not.toBe(0);
        }
      },
    });
  });

  // NOTE: see header comment #2 -- same limitation as TC_73.
  taggedTest(['regression'])('TC_74: Response omits product_group_ids field (not []) when the vector has no product_group_ids metadata', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.plainQueryNoTypeGroupFilter);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        if ('product_group_ids' in item) {
          expect(item.product_group_ids.length, 'product_group_ids, when present, should not be an empty-array placeholder').toBeGreaterThan(0);
        }
      },
    });
  });

  taggedTest(['regression'])('TC_75: product_type_ids is not an array', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_75 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_76: product_type_ids exceeds the max array size (300)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_76 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_77: product_type_ids containing a negative value', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_77 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_78: product_type_ids containing a value above MaxIDValue (overflow)', async ({ request }) => {
    // Live run 2026-10-29 (search_text) showed the old sentinel (99999999999)
    // is far below the real int64-max ceiling and is now ACCEPTED (200), not
    // rejected -- so this must send the actual int64-max+1 value. JSON.stringify
    // on a JS number that large loses precision, so send raw JSON text instead.
    const { response, responseBody } = await apiClient.searchImageRaw(request, USO_PRODUCT_TYPE_GROUP_RAW_DATA.productTypeOverflow);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 (dev, via Fuji): overflow message follows
    // "filter.<field> values must be <= 9223372036854775807" (int64 max).
    assertions.expectValidationError(responseBody, 'filter.product_type_ids values must be <= 9223372036854775807', { stepName: 'TC_78' });
  });

  taggedTest(['regression'])('TC_79: product_group_ids is not an array', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_79 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_80: product_group_ids exceeds the max array size (300)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_80 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_81: product_group_ids containing a negative value', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_81 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_82: product_group_ids containing a value above MaxIDValue (overflow)', async ({ request }) => {
    // Same fix as TC_78: send the real int64-max+1 value as raw JSON text
    // instead of the stale, too-small sentinel.
    const { response, responseBody } = await apiClient.searchImageRaw(request, USO_PRODUCT_TYPE_GROUP_RAW_DATA.productGroupOverflow);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 (dev, via Fuji).
    assertions.expectValidationError(responseBody, 'filter.product_group_ids values must be <= 9223372036854775807', { stepName: 'TC_82' });
  });

  taggedTest(['regression'])('TC_83: product_type_ids containing a string element (e.g. "1") instead of a number is rejected', async ({ request }) => {
  // CONFIRMED BUG (dev: Theeradon Dangtago, Slack 2026-10-28; clarified
  // 2026-10-29): the live API currently lets a string element (e.g. "1")
  // through product_type_ids instead of rejecting it with 400 -- a non-array,
  // negative, or overflow value in the same field is correctly rejected, but
  // a wrong-typed (string) element is silently accepted. Dev confirmed this
  // is a real bug and is actively fixing it. This test asserts the CORRECT
  // expected behaviour (400) and is EXPECTED TO FAIL against the live API
  // until the fix ships -- per this project's standing rule, do not relax
  // this assertion to match the current buggy behaviour; report/track it
  // instead.
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeStringElement);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 from the AZP-24580 spec review (sheet row
    // 96: "category_ids เป็น numeric string array" -> same "Please provide
    // valid <field> format" pattern, generalized to the 4 ID arrays).
    assertions.expectValidationError(responseBody, 'Please provide valid product_type_ids format', { stepName: 'TC_83' });
  });

  taggedTest(['regression'])('TC_84: product_group_ids containing a string element (e.g. "1") instead of a number is rejected', async ({ request }) => {
  // CONFIRMED BUG (dev: Theeradon Dangtago, Slack 2026-10-28; clarified
  // 2026-10-29): the live API currently lets a string element (e.g. "1")
  // through product_group_ids instead of rejecting it with 400 -- a non-array,
  // negative, or overflow value in the same field is correctly rejected, but
  // a wrong-typed (string) element is silently accepted. Dev confirmed this
  // is a real bug and is actively fixing it. This test asserts the CORRECT
  // expected behaviour (400) and is EXPECTED TO FAIL against the live API
  // until the fix ships -- per this project's standing rule, do not relax
  // this assertion to match the current buggy behaviour; report/track it
  // instead.
    const { response, responseBody } = await apiClient.searchImage(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupStringElement);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 from the AZP-24580 spec review (sheet row
    // 96: "category_ids เป็น numeric string array" -> same "Please provide
    // valid <field> format" pattern, generalized to the 4 ID arrays) --
    // EXCEPT product_group_ids, whose field name in this message is singular
    // ("product_group_id", no trailing s), confirmed via a real search_text
    // run on 2026-10-29 (TC_74 there). Inferred to apply here too (not yet
    // independently confirmed on search_image's own live run).
    assertions.expectValidationError(responseBody, 'Please provide valid product_group_id format', { stepName: 'TC_84' });
  });
});
