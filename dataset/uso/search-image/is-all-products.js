const { IMAGE_PATHS } = require('./image-paths');
const P = IMAGE_PATHS.VALID_IMAGE_PATH;

const USO_IS_ALL_PRODUCTS_DATA = {
  isAllProductsOne: { image_path: P, filter: { status: 'ACTIVE', is_all_products: 1 } },
  isAllProductsOmitted: { image_path: P, filter: { status: 'ACTIVE' } },
  isAllProductsZero: { image_path: P, filter: { status: 'ACTIVE', is_all_products: 0 } },
  isAllProductsTwo: { image_path: P, filter: { status: 'ACTIVE', is_all_products: 2 } },
  isAllProductsBoolTrue: { image_path: P, filter: { status: 'ACTIVE', is_all_products: true } },
  isAllProductsBoolFalse: { image_path: P, filter: { status: 'ACTIVE', is_all_products: false } },

  // filter.is_all_products only accepts a boolean or an integer-valued
  // number; a string or a number with a fractional part is rejected (400).
  isAllProductsString: { image_path: P, filter: { status: 'ACTIVE', is_all_products: '1' } },
  isAllProductsNonInteger: { image_path: P, filter: { status: 'ACTIVE', is_all_products: 1.5 } },
};

module.exports = { USO_IS_ALL_PRODUCTS_DATA };
