const USO_IS_ALL_PRODUCTS_DATA = {
  isAllProductsOne: { filter: { status: 'ACTIVE', is_all_products: 1 } },
  isAllProductsOmitted: { filter: { status: 'ACTIVE' } },
  isAllProductsZero: { filter: { status: 'ACTIVE', is_all_products: 0 } },
  isAllProductsTwo: { filter: { status: 'ACTIVE', is_all_products: 2 } },
  isAllProductsBoolTrue: { filter: { status: 'ACTIVE', is_all_products: true } },
  isAllProductsBoolFalse: { filter: { status: 'ACTIVE', is_all_products: false } },

  // filter.is_all_products only accepts a boolean or an integer-valued
  // number; a string or a number with a fractional part is rejected (400).
  isAllProductsString: { filter: { status: 'ACTIVE', is_all_products: '1' } },
  isAllProductsNonInteger: { filter: { status: 'ACTIVE', is_all_products: 1.5 } },
};

module.exports = { USO_IS_ALL_PRODUCTS_DATA };
