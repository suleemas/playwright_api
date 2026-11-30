function product(productId, overrides = {}) {
  return {
    product_id: productId,
    product_code: 'sadsadsa',
    price_base: 20,
    price_sale: 25,
    price_flashsale: 60,
    qty: 2000,
    qty_original: 90,
    qty_limit: 0,
    qty_limit_original: 70,
    status: 0,
    flashsale_startdate: '2024-11-07T05:00:00',
    flashsale_enddate: '2024-11-07T11:00:00',
    slab_prices: { multi_price_tiers: [], slab_price_description: '' },
    ...overrides,
  };
}

function createTc01Data() {
  return {
    seedProducts: [product(9340, { price_flashsale: 60, qty_limit: 2_000_000 })],
    decreases: [{ product_id: 9340, qty: 1999, includeStoreId: true }],
    inventoryMode: 'decrease',
  };
}

function createTc02Data() {
  return {
    seedProducts: [
      product(9341, { price_flashsale: 0, qty: 20_000, qty_limit: 0 }),
      product(5341, { product_code: '', price_flashsale: 0, qty: 880_000, qty_limit: 0 }),
    ],
    decreases: [
      { product_id: 9341, qty: 1999, includeStoreId: true },
      { product_id: 5341, qty: 19.32, includeStoreId: true },
    ],
    inventoryMode: 'decrease',
  };
}

function createTc03Data() {
  return {
    seedProducts: [],
    decreases: [{ product_id: 5395748355435435, qty: 10, includeStoreId: true }],
    expectedError: {
      code: 502,
      message: (storeId) => (
        `[Inventory] HTTP 400: seller_id: 93, store_id: ${storeId}, product_id: 5395748355435435 not found`
      ),
    },
    expectedProducts: [{ product_id: -1, qty: 10, remain_qty: 0 }],
    inventoryMode: 'unchanged',
  };
}

function createTc04Data() {
  return {
    seedProducts: [product(9343, { price_flashsale: 60, qty_limit: 100_000 })],
    decreases: [
      { product_id: 9343, qty: 80, includeStoreId: true },
      { product_id: 5395748353, qty: 10, includeStoreId: true },
      { product_id: 63658888213, qty: 10, includeStoreId: true },
    ],
    expectedError: {
      code: 502,
      message: (storeId) => (
        `[Inventory] HTTP 400: seller_id: 93, store_id: ${storeId}, product_id: 5395748353 not found`
      ),
    },
    expectedProducts: [
      { product_id: 9343, qty: 80, remain_qty: 100_000 },
      { product_id: -1, qty: 10, remain_qty: 0 },
      { product_id: -1, qty: 10, remain_qty: 0 },
    ],
    inventoryMode: 'unchanged',
  };
}

function createTc05Data() {
  return {
    seedProducts: [
      product(9344, { price_flashsale: 99, qty: 2000, qty_limit: 88_888 }),
      product(5344, { product_code: '', price_flashsale: -1, qty: 889_999, qty_limit: 790_809 }),
    ],
    decreases: [
      { product_id: 9344, qty: 0, includeStoreId: true },
      { product_id: 5344, qty: 0, includeStoreId: true },
    ],
    inventoryMode: 'unchanged',
  };
}

function createTc07Data() {
  return {
    seedProducts: [product(9346, { price_flashsale: 60, qty_limit: 700_000 })],
    decreases: [
      { product_id: 9346, qty: 10, includeStoreId: true },
      { product_id: 9346, qty: 80, includeStoreId: true },
    ],
    expectedError: {
      code: 400,
      message: 'Request contains duplicate group: seller_id, store_id, and product_id',
    },
    inventoryMode: 'unchanged',
  };
}

function createTc08Data() {
  return {
    seedProducts: [
      product(9347, { price_flashsale: 99, qty: 200_032, qty_limit: 2_000_321.787 }),
      product(5347, {
        product_code: '',
        price_flashsale: -1,
        qty: 434_324.9898,
        qty_limit: 434_324.99,
      }),
    ],
    decreases: [
      { product_id: 9347, qty: 28.43, includeStoreId: true },
      { product_id: 5347, qty: 27, includeStoreId: true },
    ],
    inventoryMode: 'decrease',
  };
}

function createTc09Data() {
  return {
    seedProducts: [
      product(9348, { price_flashsale: 99, qty: 8_912_830, qty_limit: 8_918_390 }),
      product(5348, { product_code: '', price_flashsale: -1, qty: 80_098, qty_limit: 89_989 }),
    ],
    decreases: [
      { product_id: 9348, qty: 20, includeStoreId: true },
      { product_id: 5348, qty: -2, includeStoreId: true },
    ],
    expectedError: {
      code: 400,
      message: "Key: 'AdjustQtyReq.Products[1].Qty' Error:Field validation for 'Qty' failed on the 'gte' tag",
    },
    inventoryMode: 'unchanged',
  };
}

function createTc10Data() {
  return {
    seedProducts: [
      product(9349, { price_flashsale: 99, qty: 1, qty_limit: 3 }),
      product(5349, { product_code: '', price_flashsale: -1, qty: 2, qty_limit: 89_989 }),
    ],
    decreases: [
      { product_id: 9349, qty: 2000, includeStoreId: true },
      { product_id: 5349, qty: 1000, includeStoreId: true },
    ],
    expectedError: {
      code: 502,
      messageIncludes: 'insufficient qty for decrease',
    },
    expectedProducts: [
      { product_id: 9349, qty: 2000, remain_qty: 3 },
      { product_id: 5349, qty: 1000, remain_qty: 2 },
    ],
    inventoryMode: 'unchanged',
  };
}

module.exports = {
  createTc01Data,
  createTc02Data,
  createTc03Data,
  createTc04Data,
  createTc05Data,
  createTc07Data,
  createTc08Data,
  createTc09Data,
  createTc10Data,
};
