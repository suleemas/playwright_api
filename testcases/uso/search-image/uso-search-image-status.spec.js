const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-image/api-client');
const assertions = require('../../../commons/uso/search-image/assertions');
const { USO_STATUS_DATA } = require('../../../dataset/uso/search-image/status');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Image API - status value folding', () => {
  taggedTest(['regression'])('TC_41: filter.status="active" (full word, lowercase) folds to A, same as ACTIVE', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_STATUS_DATA.statusActiveLower);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.status).toBe('A');
      },
    });
  });

  taggedTest(['regression'])('TC_42: filter.status="A" (already the short form) still works correctly', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_STATUS_DATA.statusShortUpper);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.status).toBe('A');
      },
    });
  });

  taggedTest(['regression'])('TC_43: filter.status="a" (lowercase short form) folds to A', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_STATUS_DATA.statusShortLower);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.status).toBe('A');
      },
    });
  });

  taggedTest(['regression'])('TC_44: filter.status="INACTIVE" matches metadata stored as "I"', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_STATUS_DATA.statusInactive);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.status).toBe('I');
      },
    });
  });
});
