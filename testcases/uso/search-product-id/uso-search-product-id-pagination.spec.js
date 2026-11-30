const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-product-id/api-client');
const assertions = require('../../../commons/uso/search-product-id/assertions');
const { USO_PAGINATION_DATA } = require('../../../dataset/uso/search-product-id/pagination');
const { PRODUCT_IDS } = require('../../../dataset/uso/search-product-id/product-ids');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Product_id API - Pagination (limit/offset)', () => {
  taggedTest(['regression'])('TC_13: limit defaults to 20 when omitted', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PAGINATION_DATA.limitOmitted);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 20, offset: 0 });
  });

  taggedTest(['regression'])('TC_14: limit=0 (lower boundary) is accepted', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PAGINATION_DATA.limitZero);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 0, offset: 0 });
  });

  taggedTest(['regression'])('TC_15: limit=1000 (upper boundary) is accepted', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PAGINATION_DATA.limitMax);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 1000, offset: 0 });
  });

  taggedTest(['regression'])('TC_16: limit=1001 (above max) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PAGINATION_DATA.limitAboveMax);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'limit must be between 0 and 1000', { limit: 1001, offset: 0 });
  });

  taggedTest(['regression'])('TC_17: negative limit (-1) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PAGINATION_DATA.limitNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'limit must be between 0 and 1000', { limit: -1, offset: 0 });
  });

  taggedTest(['regression'])('TC_18: offset defaults to 0 when omitted', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PAGINATION_DATA.offsetOmitted);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 20, offset: 0 });
  });

  taggedTest(['regression'])('TC_19: offset=10000 is accepted', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PAGINATION_DATA.offsetMax);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 0, offset: 10000 });
  });

  taggedTest(['regression'])('TC_20: offset=10001 (above max) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PAGINATION_DATA.offsetAboveMax);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'offset must be between 0 and 10000', { limit: 0, offset: 10001 });
  });

  taggedTest(['regression'])('TC_21: negative offset (-1) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PAGINATION_DATA.offsetNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'offset must be between 0 and 10000', { limit: 20, offset: -1 });
  });

  taggedTest(['regression'])('TC_22: 400 when offset + limit exceeds the max result window (10000)', async ({ request }) => {
    // offset's own basic range turned out to go all the way up to the window
    // value itself (10000), not a fixed 1000 as first assumed -- confirmed
    // 2026-10-29 (see the offset=10000-accepted / offset=10001-rejected cases
    // above). With limit's own max also at 1000, offset+limit CAN exceed the
    // 10000 window (e.g. offset near the top of its own range with a non-zero
    // limit), so this case is reachable after all. offset=9981 + limit=20 is
    // the minimal violation (sum=10001, one over the window).
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_PAGINATION_DATA.offsetPlusLimitExceedsWindow);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'offset + limit exceeds the maximum result window (max 10000)', { limit: 20, offset: 9981 });
  });
});
