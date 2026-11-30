const env = process.env.env || 'dev';

const USO_ENDPOINTS = {
  searchTextUrl: `http://core-uso-api.${env}-ngw.amaze-x.com/api/v1/search/text`,
};
const USO_ENDPOINTS_search_id = {
  searchIdUrl: `http://core-uso-api.${env}-ngw.amaze-x.com/api/v1/search/`,
};

module.exports = {
  USO_ENDPOINTS,
  USO_ENDPOINTS_search_id,
};
