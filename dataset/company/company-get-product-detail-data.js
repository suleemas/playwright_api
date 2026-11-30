const PRODUCT_IDS = {
  tc71: 16071,
  tc72: 16072,
  tc73: 16073,
  tc08: 16080,
  tc09: 16090,
  tc10: 16100,
  tc11: 16110,
};

function product(productId, productCode, overrides = {}) {
  if (!/^\d{5}$/.test(String(productId))) {
    throw new Error(`get_product_detail product_id must be 5 digits: ${productId}`);
  }

  return {
    product_id: productId,
    product_code: productCode,
    price_base: 20,
    price_sale: 25,
    price_flashsale: 60,
    qty: 2000,
    qty_original: 660,
    qty_limit: 666,
    qty_limit_original: 661,
    status: 0,
    flashsale_startdate: '2024-11-07T05:00:00',
    flashsale_enddate: '2024-11-07T11:00:00',
    slab_prices: {
      multi_price_tiers: [{ qty: 5, tier: 1, price: 30 }],
      slab_price_description: 'Jane Buy 1688',
    },
    ...overrides,
  };
}

function productProperty(productId, values) {
  return { product_id: productId, ...values };
}

function createTc71Data() {
  return {
    seedProduct: product(PRODUCT_IDS.tc71, '72533862'),
    expectedCode: 'non-empty',
  };
}

function createTc72Data() {
  return {
    seedProduct: product(PRODUCT_IDS.tc72, '', {
      price_flashsale: 0,
      status: 1,
    }),
    expectedCode: 'empty',
  };
}

function createTc73Data() {
  return {
    seedProduct: product(PRODUCT_IDS.tc73, 'hsjdhfjkdsjfdsjkfsdjghsdf'),
    expectedCode: 'non-empty',
  };
}

function createTc08Data() {
  return {
    seedProduct: product(PRODUCT_IDS.tc08, '', {
      price_base: -1,
      price_sale: -1,
      price_flashsale: 0,
      qty: 0,
      qty_original: 0,
      qty_limit: 666,
      qty_limit_original: 661,
      flashsale_startdate: '0000-00-00 00:00:00',
      flashsale_enddate: '0000-00-00 00:00:00',
      slab_prices: { multi_price_tiers: [], slab_price_description: '' },
    }),
    productProperty: productProperty(PRODUCT_IDS.tc08, {
      product_code: 'jdshfjdsbfjdnsfjdshgj',
      price_base: 999,
      sdhfhdsdsnfjd: 'test get_product_dettail',
      price_sale: 888,
      price_flashsale: 77,
      status: 1,
      flashsale_startdate: '2024-11-07T05:00:00',
      flashsale_enddate: '2024-11-07T11:00:00',
      slab_prices: {
        multi_price_tiers: [{ qty: 5, tier: 1, price: 30 }],
        slab_price_description: 'Jane Buy 1688',
      },
    }),
    expectedCode: 'empty',
  };
}

function createTc09Data() {
  return {
    seedProduct: product(PRODUCT_IDS.tc09, '', {
      price_base: -1,
      price_sale: -1,
      price_flashsale: 0,
      qty: 0,
      qty_original: 0,
      qty_limit: 666,
      qty_limit_original: 661,
      status: 0,
      flashsale_startdate: '0000-00-00 00:00:00',
      flashsale_enddate: '0000-00-00 00:00:00',
      slab_prices: { multi_price_tiers: [], slab_price_description: '' },
    }),
    productProperty: productProperty(PRODUCT_IDS.tc09, {}),
    expectedCode: 'empty',
    expectedProperties: {},
  };
}

function createTc10Data() {
  return {
    seedProduct: product(PRODUCT_IDS.tc10, '', {
      price_base: -1,
      price_sale: -1,
      price_flashsale: 0,
      qty: 0,
      qty_original: 0,
      qty_limit: 666,
      qty_limit_original: 661,
      status: 1,
      flashsale_startdate: '0000-00-00 00:00:00',
      flashsale_enddate: '0000-00-00 00:00:00',
      slab_prices: { multi_price_tiers: [], slab_price_description: '' },
    }),
    productProperty: productProperty(PRODUCT_IDS.tc10, {
      product_code: 'jdshfjdsbfjdnsfjdshgj',
      price_base: 999,
      sdhfhdsdsnfjd: 'test get_product_dettail',
      price_sale: 888,
      price_flashsale: 77,
      status: false,
      flashsale_startdate: '2024-11-07T05:00:00',
      flashsale_enddate: '2024-11-07T11:00:00',
      slab_prices: {
        multi_price_tiers: [{ qty: 5, tier: 1, price: 30 }],
        slab_price_description: 'Jane Buy 1688',
      },
    }),
    expectedCode: 'empty',
  };
}

function createTc11Data() {
  return {
    seedProduct: product(PRODUCT_IDS.tc11, '', {
      price_base: -1,
      price_sale: -1,
      price_flashsale: 0,
      qty: 0,
      qty_original: 0,
      qty_limit: 666,
      qty_limit_original: 661,
      status: 1,
      flashsale_startdate: '0000-00-00 00:00:00',
      flashsale_enddate: '0000-00-00 00:00:00',
      slab_prices: { multi_price_tiers: [], slab_price_description: '' },
    }),
    productProperty: productProperty(PRODUCT_IDS.tc11, {
      product_code: 'jdshfjdsbfjdnsfjdshgj',
      price_base: 999,
      sdhfhdsdsnfjd: 'test get_product_dettail',
      price_sale: 888,
      price_flashsale: 77,
      status: true,
      flashsale_startdate: '2024-11-07T05:00:00',
      flashsale_enddate: '2024-11-07T11:00:00',
      slab_prices: {
        multi_price_tiers: [{ qty: 5, tier: 1, price: 30 }],
        slab_price_description: 'Jane Buy 1688',
      },
    }),
    expectedCode: 'empty',
  };
}

module.exports = {
  SELLER_ID: '93',
  createTc71Data,
  createTc72Data,
  createTc73Data,
  createTc08Data,
  createTc09Data,
  createTc10Data,
  createTc11Data,
};
