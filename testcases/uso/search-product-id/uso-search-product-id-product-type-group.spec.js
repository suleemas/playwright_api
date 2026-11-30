const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-product-id/api-client');
const assertions = require('../../../commons/uso/search-product-id/assertions');
const { USO_PRODUCT_TYPE_GROUP_DATA, USO_PRODUCT_TYPE_GROUP_RAW_DATA } = require('../../../dataset/uso/search-product-id/product-type-group');
const { PRODUCT_IDS } = require('../../../dataset/uso/search-product-id/product-ids');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

// Source: USO_ProductType_ProductGroup_Test_Cases.numbers, "Search Product ID"
// sheet (TC_57-TC_81), a follow-up to AZP-20599 adding two new array filters:
//   filter.product_type_ids   -- IN semantics against a single product_type_id
//   filter.product_group_ids  -- array-membership OR semantics (shares >=1 id)
// combined with AND when both are supplied together.
//
// IMPORTANT / things that need checking or filling in before trusting these
// results (see dataset/uso/search-product-id/product-type-group.js for the
// same note in more detail):
//   1. None of the 17 "Success" cases below have a recorded real response --
//      the source sheet only describes the desired behaviour in prose
//      ("using a product with product_type_id=5", etc.) without giving an
//      actual product_id known to produce that data. Every request here uses
//      PRODUCT_IDS.WITH_VECTOR (see dataset/uso/search-product-id/product-ids.js)
//      with no name/description, so the search is driven by that product_id's
//      own vector; whether its result set includes products backfilled with
//      product_type_id/product_group_ids metadata has NOT been confirmed. If
//      it doesn't, the eachProduct checks below simply iterate 0 times and
//      the test passes vacuously. Confirm with dev/QA before relying on these.
//   2. TC_72/TC_73 (omitted-field checks) specifically need a product that is
//      confirmed to have NO product_type_id / NO product_group_ids backfilled
//      at all -- there is no way to force that from the request, so these
//      two only verify the *shape* is valid whenever the key happens to be
//      present.
//   3. TC_74-TC_81 (validation errors) are all marked "[PROPOSED - pending
//      dev confirmation]" in the source sheet -- asserted with a soft
//      (non-empty-string) message check instead of an exact string. Confirm
//      the exact wording with dev and tighten these once known.
//   4. commons/uso/search-product-id/assertions.js's expectProductShape was
//      extended to allow product_type_id (number, optional) and
//      product_group_ids (array, optional) as valid product keys -- without
//      this change, every test in this whole suite (not just this file)
//      would start failing the moment the live API returns a product
//      carrying either field. The same change was made in
//      commons/uso/search-text/assertions.js and
//      commons/uso/search-image/assertions.js.
test.describe('USO Search Product_id API - filter.product_type_ids / filter.product_group_ids', () => {
  taggedTest(['regression'])('TC_57: product_type_ids=[1] matches a product with product_type_id=1', async ({ request }) => {
    // Value updated 2026-10-30 (real run, via Fuji): 1 is the confirmed real
    // product_type_id for this product's own-vector search.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productTypeSingle);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_type_id' in item, 'every returned product should carry product_type_id since the filter is active').toBe(true);
        expect(item.product_type_id, 'product_type_id should be exactly 1').toBe(1);
      },
    });
  });

  taggedTest(['regression'])('TC_58: product_type_ids=[1,2] matches product_type_id=1 (first value in array)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_type_id' in item).toBe(true);
        expect([1, 2], 'product_type_id should be in [1,2] (IN semantics)').toContain(item.product_type_id);
      },
    });

    // Forced check added 2026-10-30 per explicit instruction: requires a
    // product with product_type_id=1 specifically (confirmed real value).
    const hasProductType1 = responseBody.data.products.some((item) => item.product_type_id === 1);
    expect(
      hasProductType1,
      'at least one returned product must specifically have product_type_id=1 -- otherwise this test cannot prove the first filter value actually matches anything',
    ).toBe(true);
  });

  taggedTest(['regression'])('TC_59: product_type_ids=[1,2] matches product_type_id=2 (second value in array)', async ({ request }) => {
    // CAVEAT (see dataset file's header comment): 2 is NOT a confirmed real
    // product_type_id for this product's own-vector search. The forced
    // check below requires a product with product_type_id=2 specifically --
    // it will FAIL until a real second value is confirmed with dev. Do not
    // relax this check to make it pass.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMulti);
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

  taggedTest(['regression'])('TC_60: product_type_ids=[1,2] excludes a product whose product_type_id is not in the list', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect(item.product_type_id, 'no returned product should have product_type_id=9 (not in [1,2])').not.toBe(9);
        expect([1, 2]).toContain(item.product_type_id);
      },
    });
  });

  taggedTest(['regression'])('TC_61: product_type_ids filter excludes a product that has no product_type_id metadata key at all', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productTypeMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect('product_type_id' in item, 'a product with no product_type_id key at all should never pass this filter').toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_62: product_type_ids=[] (empty array) is equivalent to no filter at all', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productTypeEmpty);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_63: product_group_ids=[1] (single value) matches correctly', async ({ request }) => {
    // Value updated 2026-10-30 (real run, via Fuji): 1 is the confirmed real
    // product_group_ids value for this product's own-vector search.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productGroupSingle);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_group_ids' in item, 'every returned product should carry product_group_ids since the filter is active').toBe(true);
        expect(item.product_group_ids, 'product_group_ids should include 1').toContain(1);
      },
    });
  });

  taggedTest(['regression'])('TC_64: product_group_ids=[1,2] matches a product sharing element 1 (array-membership OR, multi-value filter)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect('product_group_ids' in item).toBe(true);
        const sharesAny = item.product_group_ids.some((id) => [1, 2].includes(id));
        expect(sharesAny, 'product_group_ids should share at least one element with [1,2]').toBe(true);
      },
    });

    // Forced check added 2026-10-30 per explicit instruction: requires a
    // product whose product_group_ids specifically contains 1 (confirmed
    // real value).
    const hasGroup1 = responseBody.data.products.some((item) => (item.product_group_ids || []).includes(1));
    expect(
      hasGroup1,
      'at least one returned product must specifically have product_group_ids containing 1 -- otherwise this test cannot prove the first filter value actually matches anything',
    ).toBe(true);
  });

  taggedTest(['regression'])('TC_65: product_group_ids=[1,2] matches a product sharing element 2 (array-membership OR)', async ({ request }) => {
    // CAVEAT (see dataset file's header comment): 2 is NOT a confirmed real
    // product_group_ids value for PRODUCT_IDS.WITH_VECTOR's own-vector
    // search (confirmed empty across every recorded CSV run). Per explicit
    // instruction (2026-10-30), this test uses a DIFFERENT anchor product_id
    // (PRODUCT_IDS.WITH_VECTOR_GROUP_2 = 300014) instead, to try to find a
    // vector-neighbor result that actually contains product_group_ids=2.
    // The forced check below requires a product whose product_group_ids
    // specifically contains 2 -- it will still FAIL if 300014's own
    // neighborhood also doesn't contain one. Do not relax this check to
    // make it pass; if it still fails, a different product_id is needed.
    // limit raised to 1000 to give the forced check the best chance of
    // finding a match in a larger page.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR_GROUP_2, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMultiLimit1000);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        const sharesAny = item.product_group_ids.some((id) => [1, 2].includes(id));
        expect(sharesAny).toBe(true);
      },
    });

    const hasGroup2 = responseBody.data.products.some((item) => (item.product_group_ids || []).includes(2));
    expect(
      hasGroup2,
      'at least one returned product must specifically have product_group_ids containing 2 -- otherwise this test cannot prove the second filter value actually matches anything',
    ).toBe(true);
  });

  taggedTest(['regression'])('TC_66: product_group_ids=[1,2] excludes a product with no shared elements', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        const sharesAny = item.product_group_ids.some((id) => [1, 2].includes(id));
        expect(sharesAny, 'a product_group_ids with no shared element (e.g. [3,4]) should never pass this filter').toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_67: product_group_ids=[5,7] excludes a product whose product_group_ids is an empty array', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productGroupMulti);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect(item.product_group_ids.length, 'product_group_ids=[] should never pass this filter').toBeGreaterThan(0);
      },
    });
  });

  taggedTest(['regression'])('TC_68: product_group_ids=[] (empty array) is equivalent to no filter at all', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productGroupEmpty);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_69: product_type_ids + product_group_ids together: both conditions pass (AND)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.combinedBothFilters);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.product_type_id, 'product_type_id should be exactly 1').toBe(1);
        expect(item.product_group_ids, 'product_group_ids should include 1').toContain(1);
      },
    });
  });

  taggedTest(['regression'])('TC_70: product_type_ids + product_group_ids together: product_type fails even though group passes (AND, not OR)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.combinedBothFilters);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        expect(item.product_type_id, 'a product with product_type_id=9 should be excluded even if its product_group_ids passes').not.toBe(9);
        expect(item.product_type_id).toBe(1);
      },
    });
  });

  taggedTest(['regression'])('TC_71: product_type_ids + product_group_ids together: group fails even though type passes (AND, not OR)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.combinedBothFilters);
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
  taggedTest(['regression'])('TC_72: Response omits product_type_id field (not 0) when the vector has no product_type_id metadata', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.plainQueryNoTypeGroupFilter);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        if ('product_type_id' in item) {
          expect(item.product_type_id, 'product_type_id, when present, should be a real value, not a 0 placeholder').not.toBe(0);
        }
      },
    });
  });

  // NOTE: see header comment #2 -- same limitation as TC_72.
  taggedTest(['regression'])('TC_73: Response omits product_group_ids field (not []) when the vector has no product_group_ids metadata', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.plainQueryNoTypeGroupFilter);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      eachProduct: (item) => {
        if ('product_group_ids' in item) {
          expect(item.product_group_ids.length, 'product_group_ids, when present, should not be an empty-array placeholder').toBeGreaterThan(0);
        }
      },
    });
  });

  taggedTest(['regression'])('TC_74: product_type_ids is not an array', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productTypeNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_74 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_75: product_type_ids exceeds the max array size (300)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productTypeTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_75 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_76: product_type_ids containing a negative value', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productTypeNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_76 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_77: product_type_ids containing a value above MaxIDValue (overflow)', async ({ request }) => {
    // Live run 2026-10-29 (search_text) showed the old sentinel (99999999999)
    // is far below the real int64-max ceiling and is now ACCEPTED (200), not
    // rejected -- so this must send the actual int64-max+1 value. JSON.stringify
    // on a JS number that large loses precision, so send raw JSON text instead.
    const { response, responseBody } = await apiClient.searchProductIdRaw(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_RAW_DATA.productTypeOverflow);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 (dev, via Fuji): overflow message follows
    // "filter.<field> values must be <= 9223372036854775807" (int64 max).
    assertions.expectValidationError(responseBody, 'filter.product_type_ids values must be <= 9223372036854775807', { stepName: 'TC_77' });
  });

  taggedTest(['regression'])('TC_78: product_group_ids is not an array', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productGroupNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_78 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_79: product_group_ids exceeds the max array size (300)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productGroupTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_79 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_80: product_group_ids containing a negative value', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productGroupNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_80 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_81: product_group_ids containing a value above MaxIDValue (overflow)', async ({ request }) => {
    // Same fix as TC_77: send the real int64-max+1 value as raw JSON text
    // instead of the stale, too-small sentinel.
    const { response, responseBody } = await apiClient.searchProductIdRaw(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_RAW_DATA.productGroupOverflow);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 (dev, via Fuji).
    assertions.expectValidationError(responseBody, 'filter.product_group_ids values must be <= 9223372036854775807', { stepName: 'TC_81' });
  });

  taggedTest(['regression'])('TC_82: product_type_ids containing a string element (e.g. "1") instead of a number is rejected', async ({ request }) => {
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
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productTypeStringElement);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 from the AZP-24580 spec review (sheet row
    // 98: "filter.product_type_ids เป็น string array; HTTP 400").
    assertions.expectValidationError(responseBody, 'Please provide valid product_type_ids format', { stepName: 'TC_82' });
  });

  taggedTest(['regression'])('TC_83: product_group_ids containing a string element (e.g. "1") instead of a number is rejected', async ({ request }) => {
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
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PRODUCT_TYPE_GROUP_DATA.productGroupStringElement);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 from the AZP-24580 spec review (sheet row
    // 99: "filter.product_group_ids เป็น mixed string array; HTTP 400").
    // NOTE: the sheet's own example literally says "product_group_id"
    // (singular, no trailing s) here, unlike every other field-name message
    // in the same sheet (e.g. "product_type_ids" above, plural). This looks
    // like a typo in the spec, but is asserted exactly as written below --
    // if this fails against the live API with the plural "product_group_ids"
    // instead, that's the spec typo surfacing, not a real bug; flip this one
    // string and move on rather than re-opening the investigation.
    assertions.expectValidationError(responseBody, 'Please provide valid product_group_id format', { stepName: 'TC_83' });
  });
});
