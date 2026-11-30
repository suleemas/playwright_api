const env = process.env.env || 'dev';

const USO_ENDPOINTS = {
  searchProductIdUrl: (productId) => `http://core-uso-api.${env}-ngw.amaze-x.com/api/v1/search/${productId}`,
};

module.exports = {
  USO_ENDPOINTS,
};
