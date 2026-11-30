const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-product-id/api-client');
const assertions = require('../../../commons/uso/search-product-id/assertions');
const { USO_BRAND_DATA, USO_BRAND_RAW_DATA } = require('../../../dataset/uso/search-product-id/brand');
const { PRODUCT_IDS } = require('../../../dataset/uso/search-product-id/product-ids');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Product_id API - filter.brand_ids', () => {
  taggedTest(['regression'])('TC_44: brand_ids=[] (empty array) is equivalent to no brand filter at all', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_BRAND_DATA.brandIdsEmpty);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_45: brand_ids=[0] (single value) filters correctly', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_BRAND_DATA.brandIdsSingle);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.brand_ids, 'every product should include brand 0').toContain(0);
      },
    });
  });

  taggedTest(['regression'])('TC_46: brand_ids=[0, 888] (multiple values) uses OR ($in) semantics', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_BRAND_DATA.brandIdsMultiple);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        const matchesAny = (item.brand_ids || []).some((id) => [0, 888].includes(id));
        expect(matchesAny, 'every product should match brand 0 or 888').toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_47: brand_ids containing a negative value is rejected', async ({ request }) => {
    // Confirmed wording carried over from the equivalent search_text /
    // search_image regression tests -- this sheet's own draft left the exact
    // message as a placeholder.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_BRAND_DATA.brandIdsNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.brand_ids values must be >= 0');
  });

  taggedTest(['regression'])('TC_48: brand_ids array with more than 300 elements is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_BRAND_DATA.brandIdsTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.brand_ids must have at most 300 items');
  });

  taggedTest(['regression'])('TC_49: brand_ids with exactly 300 elements (upper boundary) is accepted', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_BRAND_DATA.brandIdsMaxBoundary);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_50: brand_ids is rejected when not an array', async ({ request }) => {
    // Confirmed wording carried over from the equivalent search_text /
    // search_image regression tests -- this sheet's own draft only noted
    // "brand_ids must be array" as a rough description.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_BRAND_DATA.brandIdsNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Please provide valid brand_ids format');
  });

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below --- //

  taggedTest(['regression'])('TC_91: filter.brand_ids containing a value above int64 max (9223372036854775807) is rejected', async ({ request }) => {
    // Sent as raw JSON text: JSON.stringify on a JS number this large loses
    // precision and would not actually exercise the overflow check.
    const { response, responseBody } = await apiClient.searchProductIdRaw(request, PRODUCT_IDS.WITH_VECTOR, USO_BRAND_RAW_DATA.brandIdsAboveMaxInt64);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 (dev, via Fuji).
    assertions.expectValidationError(responseBody, 'filter.brand_ids values must be <= 9223372036854775807', { stepName: 'TC_91' });
  });
});
