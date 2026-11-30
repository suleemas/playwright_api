const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-text/api-client');
const assertions = require('../../../commons/uso/search-text/assertions');
const { USO_BASIC_DATA } = require('../../../dataset/uso/search-text/basic');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Text API - Basic', () => {

  taggedTest(['smoke', 'regression'])('TC_01: should return matched products for a valid keyword search with default pagination', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_BASIC_DATA.searchValid);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['smoke', 'regression'])('TC_02: should return 400 when keyword is missing', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_BASIC_DATA.searchMissingKeyword);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Please provide keyword');
  });
});
