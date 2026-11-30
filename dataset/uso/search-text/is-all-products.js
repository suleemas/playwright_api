const USO_IS_ALL_PRODUCTS_DATA = {
  isAllProductsOne: { keyword: 'นม', filter: { status: 'ACTIVE', is_all_products: 1 } },
  isAllProductsOmitted: { keyword: 'นม', filter: { status: 'ACTIVE' } },
  isAllProductsZero: { keyword: 'นม', filter: { status: 'ACTIVE', is_all_products: 0 } },
  isAllProductsTwo: { keyword: 'นม', filter: { status: 'ACTIVE', is_all_products: 2 } },
  isAllProductsBoolTrue: { keyword: 'นม', filter: { status: 'ACTIVE', is_all_products: true } },
  isAllProductsBoolFalse: { keyword: 'นม', filter: { status: 'ACTIVE', is_all_products: false } },

  // filter.is_all_products only accepts a boolean or an integer-valued
  // number; a string or a number with a fractional part is rejected (400).
  isAllProductsString: { keyword: 'นม', filter: { status: 'ACTIVE', is_all_products: '1' } },
  isAllProductsNonInteger: { keyword: 'นม', filter: { status: 'ACTIVE', is_all_products: 1.5 } },
};

module.exports = { USO_IS_ALL_PRODUCTS_DATA };
