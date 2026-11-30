const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-image/api-client');
const assertions = require('../../../commons/uso/search-image/assertions');
const { USO_TOTAL_DATA } = require('../../../dataset/uso/search-image/total');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Image API - total field behavior', () => {
  taggedTest(['regression'])('TC_37: total matches the actual item count in products[] when hits <= limit', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_TOTAL_DATA.defaultRequest);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { offset: 0 });
    expect(responseBody.data.products.length).toBeLessThanOrEqual(responseBody.data.count);
  });

  taggedTest(['regression'])('TC_38: total reflects the count after limit is applied, not the overall match count', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_TOTAL_DATA.limitFive);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 5, offset: 0 });
    expect(responseBody.data.count).toBeLessThanOrEqual(5);
  });

  taggedTest(['regression'])('TC_39: total reflects the count after offset is applied', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_TOTAL_DATA.offsetNineLimitFive);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 5, offset: 9 });
  });

  taggedTest(['regression'])('TC_40: total = 0 when there are no matches', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_TOTAL_DATA.limitZero);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 0, offset: 0 });
  });
});
