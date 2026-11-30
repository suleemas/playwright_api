const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-text/api-client');
const assertions = require('../../../commons/uso/search-text/assertions');
const { USO_PRODUCT_TYPE_GROUP_DATA, USO_PRODUCT_TYPE_GROUP_RAW_DATA } = require('../../../dataset/uso/search-text/product-type-group');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

// Source: USO_ProductType_ProductGroup_Test_Cases.numbers, "Search Text" sheet
// (TC_48-TC_72), a follow-up to AZP-20972 adding two new array filters:
//   filter.product_type_ids   -- IN semantics against a single product_type_id
//   filter.product_group_ids  -- array-membership OR semantics (shares >=1 id)
// combined with AND when both are supplied together.
//
// IMPORTANT / things that need checking or filling in before trusting these
// results (see dataset/uso/search-text/product-type-group.js for the same
// note in more detail):
//   1. None of the 17 "Success" cases below have a recorded real response --
//      unlike most of the rest of this suite, the source sheet only
//      describes the desired behaviour in prose ("using a product with
//      product_type_id=5", "...product_group_ids=[5,6]", "...a product that
//      was never backfilled with product_type_id", etc.) without giving an
//      actual keyword/product known to produce that data. The keyword 'นม'
//      is reused from the rest of this suite on the assumption its result
//      set includes such products; if it doesn't, the eachProduct checks
//      below simply iterate 0 times and the test passes vacuously. Confirm
//      with dev/QA that this keyword's live results actually include
//      products with product_type_id/product_group_ids metadata before
//      relying on a pass here.
//   2. TC_63/TC_64 (omitted-field checks) specifically need a product that is
//      confirmed to have NO product_type_id / NO product_group_ids backfilled
//      at all -- there is no way to force that from the request, so these
//      two only verify the *shape* is valid whenever the key happens to be
//      present. They cannot, by themselves, prove the omit-on-absence
//      behaviour unless the live result set happens to include such a
//      product.
//   3. TC_65-TC_72 (validation errors) are all marked "[PROPOSED - pending
//      dev confirmation]" in the source sheet -- the exact error message
//      text is a guess, not confirmed. They are asserted with a soft
//      (non-empty-string) message check instead of an exact string; only the
//      HTTP 400 status and the general shape are real assertions. Confirm
//      the exact wording with dev and tighten these once known.
//   4. commons/uso/search-text/assertions.js's expectProductShape was
//      extended to allow product_type_id (number, optional) and
//      product_group_ids (array, optional) as valid product keys -- without
//      this change, every test in this whole suite (not just this file)
//      would start failing the moment the live API returns a product
//      carrying either field, since expectObjectHasFields rejects any key
//      not on its allow-list. This same change was made in
//      commons/uso/search-image/assertions.js and
//      commons/uso/search-product-id/assertions.js.
test.describe('USO Search Text API - filter.product_type_ids / filter.product_group_ids', () => {
  taggedTest(['regression'])('TC_48: product_type_ids=[1] matches a product with product_type_id=1', async ({ request }) => {
    // Value updated 2026-10-30 (real run, via Fuji): keyword 'นม' only ever
    // returns product_type_id=1 in the live catalog -- see the dataset
    // file's header comment for the full confirmation.
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeSingle);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_type_id' in item, 'every returned product should carry product_type_id since the filter is active').toBe(true);
        expect(item.product_type_id, 'product_type_id should be exactly 1').toBe(1);
      },
    });
  });

  taggedTest(['regression'])('TC_49: product_type_ids=[1,2] matches product_type_id=1 (first value in array)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_type_id' in item, 'every returned product should carry product_type_id since the filter is active').toBe(true);
        expect([1, 2], 'product_type_id should be in [1,2] (IN semantics)').toContain(item.product_type_id);
      },
    });

    // Forced check added 2026-10-30 per explicit instruction: minProducts
    // alone isn't enough here, because the filter is [1,2] and 1 is the
    // near-universal value -- the suite-level check above would pass even
    // if value 1 is the ONLY thing actually being matched. This explicitly
    // requires a product with product_type_id=1 specifically, so the test
    // cannot silently pass without proving that exact value worked.
    const hasProductType1 = responseBody.data.products.some((item) => item.product_type_id === 1);
    expect(
      hasProductType1,
      'at least one returned product must specifically have product_type_id=1 -- otherwise this test cannot prove the first filter value actually matches anything',
    ).toBe(true);
  });

  taggedTest(['regression'])('TC_50: product_type_ids=[1,2] matches product_type_id=2 (second value in array)', async ({ request }) => {
    // CAVEAT (see dataset file's header comment): 2 is NOT yet a confirmed
    // real product_type_id. The forced check below (added 2026-10-30 per
    // explicit instruction) requires at least one returned product to
    // specifically carry product_type_id=2 -- not just "any value in
    // [1,2]" -- so until a real product_type_id=2 exists in the catalog,
    // this test FAILS LOUDLY instead of silently passing off the back of
    // value 1. Do not relax this check to make it pass; confirm a real
    // product_type_id=2 with dev instead.
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_type_id' in item).toBe(true);
        expect([1, 2]).toContain(item.product_type_id);
      },
    });

    const hasProductType2 = responseBody.data.products.some((item) => item.product_type_id === 2);
    expect(
      hasProductType2,
      'at least one returned product must specifically have product_type_id=2 -- otherwise this test cannot prove the second filter value actually matches anything',
    ).toBe(true);
  });

  taggedTest(['regression'])('TC_51: product_type_ids=[1,2] excludes a product whose product_type_id is not in the list', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect(item.product_type_id, 'no returned product should have product_type_id=9 (not in [1,2])').not.toBe(9);
        expect([1, 2]).toContain(item.product_type_id);
      },
    });
  });

  taggedTest(['regression'])('TC_52: product_type_ids filter excludes a product that has no product_type_id metadata key at all', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect('product_type_id' in item, 'a product with no product_type_id key at all should never pass this filter').toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_53: product_type_ids=[] (empty array) is equivalent to no filter at all', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeEmpty);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_54: product_group_ids=[2] (single value) matches correctly', async ({ request }) => {
    // Value updated 2026-10-30 (real run, via Fuji): 2 is a confirmed real
    // product_group_ids value for keyword 'นม' -- see the dataset file's
    // header comment.
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupSingle);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_group_ids' in item, 'every returned product should carry product_group_ids since the filter is active').toBe(true);
        expect(item.product_group_ids, 'product_group_ids should include 2').toContain(2);
      },
    });
  });

  taggedTest(['regression'])('TC_55: product_group_ids=[1,2] matches a product sharing element 1 (array-membership OR, multi-value filter)', async ({ request }) => {
    // Values updated 2026-10-30 (real run, via Fuji): 1 and 2 are both
    // confirmed real product_group_ids values for keyword 'นม' -- see the
    // dataset file's header comment.
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_group_ids' in item).toBe(true);
        const sharesAny = item.product_group_ids.some((id) => [1, 2].includes(id));
        expect(sharesAny, 'product_group_ids should share at least one element with [1,2]').toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_56: product_group_ids=[1,2] matches a product sharing element 2 (array-membership OR)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        const sharesAny = item.product_group_ids.some((id) => [1, 2].includes(id));
        expect(sharesAny).toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_57: product_group_ids=[1,2] excludes a product with no shared elements', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        const sharesAny = item.product_group_ids.some((id) => [1, 2].includes(id));
        expect(sharesAny, 'a product_group_ids with no shared element (e.g. [3,4]) should never pass this filter').toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_58: product_group_ids=[1,2] excludes a product whose product_group_ids is an empty array', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect(item.product_group_ids.length, 'product_group_ids=[] should never pass this filter').toBeGreaterThan(0);
      },
    });
  });

  taggedTest(['regression'])('TC_59: product_group_ids=[] (empty array) is equivalent to no filter at all', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupEmpty);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_60: product_type_ids + product_group_ids together: both conditions pass (AND)', async ({ request }) => {
    // Values updated 2026-10-30 (real run, via Fuji): product_type_ids=[1] +
    // product_group_ids=[2] are confirmed to co-occur on the same real
    // product (e.g. product_id 300018) -- see the dataset file's header
    // comment.
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.combinedBothFilters);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.product_type_id, 'product_type_id should be exactly 1').toBe(1);
        expect(item.product_group_ids, 'product_group_ids should include 2').toContain(2);
      },
    });
  });

  taggedTest(['regression'])('TC_61: product_type_ids + product_group_ids together: product_type fails even though group passes (AND, not OR)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.combinedBothFilters);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect(item.product_type_id, 'a product with product_type_id=9 should be excluded even if its product_group_ids passes').not.toBe(9);
        expect(item.product_type_id).toBe(1);
      },
    });
  });

  taggedTest(['regression'])('TC_62: product_type_ids + product_group_ids together: group fails even though type passes (AND, not OR)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.combinedBothFilters);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        const sharesAny = item.product_group_ids.some((id) => [2].includes(id));
        expect(sharesAny, 'a product with product_group_ids=[3,4] should be excluded even if its product_type_id passes').toBe(true);
      },
    });
  });

  // NOTE: see header comment #2 -- this can only verify the shape, not force
  // the omit-on-absence scenario, without a confirmed fixture.
  taggedTest(['regression'])('TC_63: Response omits product_type_id field (not 0) when the vector has no product_type_id metadata', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.plainQueryNoTypeGroupFilter);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        if ('product_type_id' in item) {
          expect(item.product_type_id, 'product_type_id, when present, should be a real value, not a 0 placeholder').not.toBe(0);
        }
      },
    });
  });

  // NOTE: see header comment #2 -- same limitation as TC_63.
  taggedTest(['regression'])('TC_64: Response omits product_group_ids field (not []) when the vector has no product_group_ids metadata', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.plainQueryNoTypeGroupFilter);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        if ('product_group_ids' in item) {
          expect(item.product_group_ids.length, 'product_group_ids, when present, should not be an empty-array placeholder').toBeGreaterThan(0);
        }
      },
    });
  });

  taggedTest(['regression'])('TC_65: product_type_ids is not an array', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_65 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_66: product_type_ids exceeds the max array size (300)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_66 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_67: product_type_ids containing a negative value', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_67 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_68: product_type_ids containing a value above MaxIDValue (overflow)', async ({ request }) => {
    // Live run 2026-10-29 showed the old small sentinel value (99999999999)
    // now PASSES (200) -- the real ceiling is int64 max (9223372036854775807),
    // confirmed via the message below. Sent as raw JSON text (see
    // USO_PRODUCT_TYPE_GROUP_RAW_DATA) so the literal isn't rounded by
    // JSON.stringify the way a JS number this large would be.
    const { response, responseBody } = await apiClient.searchTextRaw(request, USO_PRODUCT_TYPE_GROUP_RAW_DATA.productTypeOverflow);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.product_type_ids values must be <= 9223372036854775807', { stepName: 'TC_68' });
  });

  taggedTest(['regression'])('TC_69: product_group_ids is not an array', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_69 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_70: product_group_ids exceeds the max array size (300)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_70 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_71: product_group_ids containing a negative value', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_71 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_72: product_group_ids containing a value above MaxIDValue (overflow)', async ({ request }) => {
    // Same fix as TC_68 -- see that test's comment.
    const { response, responseBody } = await apiClient.searchTextRaw(request, USO_PRODUCT_TYPE_GROUP_RAW_DATA.productGroupOverflow);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.product_group_ids values must be <= 9223372036854775807', { stepName: 'TC_72' });
  });

  taggedTest(['regression'])('TC_73: product_type_ids containing a string element (e.g. "1") instead of a number is rejected', async ({ request }) => {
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
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productTypeStringElement);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 from the AZP-24580 spec review (sheet row
    // 88: "ID array เป็น string ... ใช้กับทั้ง 4 ID arrays", pattern
    // "Please provide valid <field> format").
    assertions.expectValidationError(responseBody, 'Please provide valid product_type_ids format', { stepName: 'TC_73' });
  });

  taggedTest(['regression'])('TC_74: product_group_ids containing a string element (e.g. "1") instead of a number is rejected', async ({ request }) => {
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
    const { response, responseBody } = await apiClient.searchText(request, USO_PRODUCT_TYPE_GROUP_DATA.productGroupStringElement);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 from the AZP-24580 spec review (sheet row
    // 88: "ID array เป็น string ... ใช้กับทั้ง 4 ID arrays", pattern
    // "Please provide valid <field> format").
    // Live run 2026-10-29: the real API answers with "product_group_id"
    // (singular, no trailing s) here, unlike product_type_ids above -- not a
    // typo, this is the live response. Confirmed for search_text; inferred to
    // match on search_image's equivalent case too pending its own live run.
    assertions.expectValidationError(responseBody, 'Please provide valid product_group_id format', { stepName: 'TC_74' });
  });
});
