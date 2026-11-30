const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-text/api-client');
const assertions = require('../../../commons/uso/search-text/assertions');
const { USO_STATUS_DATA } = require('../../../dataset/uso/search-text/status');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Text API - Status value normalization', () => {
  taggedTest(['regression'])('TC_31: filter.status="active" (lowercase full word) normalizes like "ACTIVE"', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_STATUS_DATA.statusActiveLower);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => expect(item.status).toBe('A'),
    });
  });

  taggedTest(['regression'])('TC_32: filter.status="A" (already short form) still works', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_STATUS_DATA.statusShortUpper);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => expect(item.status).toBe('A'),
    });
  });

  taggedTest(['regression'])('TC_33: filter.status="a" (lowercase short form) still works', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_STATUS_DATA.statusShortLower);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => expect(item.status).toBe('A'),
    });
  });

  taggedTest(['regression'])('TC_34: filter.status="INACTIVE" matches metadata stored as "I"', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_STATUS_DATA.statusInactive);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => expect(item.status).toBe('I'),
    });
  });
});
