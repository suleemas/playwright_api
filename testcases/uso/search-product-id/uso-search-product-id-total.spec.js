const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-product-id/api-client');
const assertions = require('../../../commons/uso/search-product-id/assertions');
const { USO_TOTAL_DATA } = require('../../../dataset/uso/search-product-id/total');
const { PRODUCT_IDS } = require('../../../dataset/uso/search-product-id/product-ids');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

// Note: products.length always equals Math.min(data.total, data.limit) -- this
// invariant is enforced inside assertions.expectSearchSuccessResponse, so these
// tests just call it with the right limit/offset and let it verify the
// pagination math dynamically against whatever total the live API returns.
test.describe('USO Search Product_id API - Total count behavior', () => {
  taggedTest(['regression'])('TC_36: total matches the actual item count in products[] when under limit', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_TOTAL_DATA.defaultRequest);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 20, offset: 0 });
  });

  taggedTest(['regression'])('TC_37: total/products respect limit when there are more matches than limit', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_TOTAL_DATA.limitFive);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 5, offset: 0 });
  });

  taggedTest(['regression'])('TC_38: total can exceed the returned page size once offset is applied', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_TOTAL_DATA.offsetNineLimitFive);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 5, offset: 9 });
    expect(responseBody.data.count, 'count should be able to exceed products.length').toBeGreaterThanOrEqual(responseBody.data.products.length);
  });

  taggedTest(['regression'])('TC_39: total = 0 when limit=0 forces an empty page', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_TOTAL_DATA.limitZero);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 0, offset: 0 });
    expect(responseBody.data.count, 'count should be 0').toBe(0);
  });
});
