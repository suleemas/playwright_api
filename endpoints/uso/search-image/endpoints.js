const env = process.env.env || 'dev';

// Note: the source test-case sheet (AZP-21747) lists an "x-api-key" header on
// every request, but it was not required when this endpoint was validated
// manually against dev (see scripts/uso-search-image-validation.js). If the
// real environment starts enforcing it, add it in commons/uso/search-image/api-client.js.
const USO_ENDPOINTS = {
  searchImageUrl: `http://core-uso-api.${env}-ngw.amaze-x.com/api/v1/search/image`,
};

module.exports = {
  USO_ENDPOINTS,
};
