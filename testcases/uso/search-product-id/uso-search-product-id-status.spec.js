const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-product-id/api-client');
const assertions = require('../../../commons/uso/search-product-id/assertions');
const { USO_STATUS_DATA } = require('../../../dataset/uso/search-product-id/status');
const { PRODUCT_IDS } = require('../../../dataset/uso/search-product-id/product-ids');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Product_id API - Status value folding', () => {
  taggedTest(['regression'])('TC_40: filter.status="active" (full word, lowercase) folds to A, same as ACTIVE', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_STATUS_DATA.statusActiveLower);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => expect(item.status).toBe('A'),
    });
  });

  taggedTest(['regression'])('TC_41: filter.status="A" (already the short form) still works correctly', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_STATUS_DATA.statusShortUpper);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => expect(item.status).toBe('A'),
    });
  });

  taggedTest(['regression'])('TC_42: filter.status="a" (lowercase short form) still works correctly', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_STATUS_DATA.statusShortLower);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => expect(item.status).toBe('A'),
    });
  });

  taggedTest(['regression'])('TC_43: filter.status="INACTIVE" matches metadata stored as "I"', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_STATUS_DATA.statusInactive);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => expect(item.status).toBe('I'),
    });
  });
});
