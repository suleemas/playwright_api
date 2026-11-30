const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-product-id/api-client');
const assertions = require('../../../commons/uso/search-product-id/assertions');
const { USO_FILTERS_DATA, USO_FILTERS_RAW_DATA } = require('../../../dataset/uso/search-product-id/filters');
const { PRODUCT_IDS } = require('../../../dataset/uso/search-product-id/product-ids');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Product_id API - Filters', () => {
  taggedTest(['regression'])('TC_23: filter.status=ACTIVE returns only active products (status "A")', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.statusActive);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.status, 'every product should have status "A" for filter.status=ACTIVE').toBe('A');
      },
    });
  });

  taggedTest(['regression'])('TC_24: filter.status longer than 10 characters is rejected', async ({ request }) => {
    // Shared validation message confirmed on search_text/search_image for
    // the same rule -- not yet separately re-run against product_id on dev.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.statusTooLong);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.status must be at most 10 characters');
  });

  taggedTest(['regression'])('TC_25: filter.seller_id with a valid value (>=1) filters results to that seller', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.sellerIdValid);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.seller_id, 'every product should have seller_id=1').toBe(1);
      },
    });
  });

  taggedTest(['regression'])('TC_26: filter.seller_id below the minimum (0) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.sellerIdBelowMin);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.seller_id must be >= 1');
  });

  taggedTest(['regression'])('TC_27: filter.seller_id above max uint64 is rejected', async ({ request }) => {
    // Shared validation message confirmed on search_text/search_image for
    // the same rule -- not yet separately re-run against product_id on dev.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.sellerIdAboveMaxUint64);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Please provide a valid seller_id');
  });

  taggedTest(['regression'])('TC_28: filter.category_ids as an array uses OR semantics', async ({ request }) => {
    // Values updated 2026-10-30 (real run, via Fuji): 3 and 25 are both
    // confirmed real category_ids for this product's own-vector search.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.categoryIdsOr);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        const matchesAny = item.category_ids.some((id) => [3, 25].includes(id));
        expect(matchesAny, 'every product should match category 3 or 25').toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_29: filter.category_ids containing a negative value is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.categoryIdsNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.category_ids values must be >= 0');
  });

  taggedTest(['regression'])('TC_30: filter.category_ids array with more than 300 elements is rejected', async ({ request }) => {
    // Shared validation message confirmed on search_text/search_image for
    // the same rule -- not yet separately re-run against product_id on dev.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.categoryIdsTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.category_ids must have at most 300 items');
  });

  taggedTest(['regression'])('TC_31: filter.category_ids as a plain integer (not an array) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.categoryIdsNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Please provide valid category_ids format');
  });

  taggedTest(['regression'])('TC_32: filter.min_score boundary values 0 and 100 are both accepted', async ({ request }) => {
    const zero = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.minScoreZero);
    expect(zero.response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(zero.responseBody, { stepName: 'TC_32 (min_score=0)' });

    const hundred = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.minScoreHundred);
    expect(hundred.response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(hundred.responseBody, { stepName: 'TC_32 (min_score=100)' });
  });

  taggedTest(['regression'])('TC_33: filter.min_score outside 0-100 is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.minScoreAboveMax);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.min_score must be between 0 and 100');
  });

  taggedTest(['regression'])('TC_34: multiple filters combine with AND logic', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.combinedFilters);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_35: returns HTTP 200 with an empty result when no products match', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.noMatchKeyword);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
    expect(responseBody.data.products, 'should return no products').toEqual([]);
    expect(responseBody.data.count, 'count should be 0').toBe(0);
  });

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below --- //

  taggedTest(['regression'])('TC_84: filter.seller_id as a quoted string ("1") is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.sellerIdString);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_84 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_85: filter.seller_id as a non-integer number (1.5) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.sellerIdNonInteger);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_85 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_86: filter.min_score=100.01 is rejected after rounding to 2 decimal places', async ({ request }) => {
    // Rounding-before-range-check rule confirmed in the AZP-24580 spec
    // (searchtext/search{product_id}/searchimage all state it identically);
    // exact message wording not separately confirmed on dev for this
    // endpoint, so this is a soft (non-empty) check for now.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.minScoreRoundingAboveMax);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_86 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_87: a top-level min_score (outside filter) is ignored, not validated', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_DATA.minScoreTopLevelIgnored);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_90: filter.category_ids containing a value above int64 max (9223372036854775807) is rejected', async ({ request }) => {
    // Sent as raw JSON text: JSON.stringify on a JS number this large loses
    // precision and would not actually exercise the overflow check.
    const { response, responseBody } = await apiClient.searchProductIdRaw(request, PRODUCT_IDS.WITH_VECTOR, USO_FILTERS_RAW_DATA.categoryIdsAboveMaxInt64);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 (dev, via Fuji) -- same "filter.<field>
    // values must be <= 9223372036854775807" pattern as the product_type_ids/
    // product_group_ids overflow cases (TC_77/TC_81).
    assertions.expectValidationError(responseBody, 'filter.category_ids values must be <= 9223372036854775807', { stepName: 'TC_90' });
  });
});
