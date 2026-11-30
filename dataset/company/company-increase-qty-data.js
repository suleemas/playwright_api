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
    seedProducts: [product(9331, { price_flashsale: 60, qty_limit: 0 })],
    increments: [{ product_id: 9331, qty: 10, includeStoreId: true }],
    expectedRemainQty: (snapshot, increment) => snapshot.qty_limit + increment.qty,
    inventoryMode: 'qty_limit',
    storeStatus: undefined,
  };
}

function createTc02Data() {
  return {
    seedProducts: [
      product(9332, { price_flashsale: 0, qty: 2000, qty_limit: 0 }),
      product(5332, { product_code: '', price_flashsale: 0, qty: 88, qty_limit: 0 }),
    ],
    increments: [
      { product_id: 9332, qty: 15, includeStoreId: true },
      { product_id: 5332, qty: 30, includeStoreId: true },
    ],
    expectedRemainQty: (snapshot, increment) => snapshot.qty + increment.qty,
    inventoryMode: 'qty',
    storeStatus: undefined,
  };
}

function createTc03Data() {
  return {
    seedProducts: [],
    increments: [{ product_id: 5395748355435435, qty: 10, includeStoreId: true }],
    expectedError: {
      code: 502,
      message: (storeId) => `[Inventory] HTTP 400: seller_id: 93, store_id: ${storeId}, product_id: 5395748355435435 not found`,
    },
    expectedProducts: [{ product_id: -1, qty: 10, remain_qty: 0 }],
    storeStatus: undefined,
  };
}

function createTc04Data() {
  return {
    seedProducts: [product(9000000)],
    increments: [
      { product_id: 9000000, qty: 80, includeStoreId: true },
      { product_id: 5395748353, qty: 10, includeStoreId: true },
      { product_id: 63658888213, qty: 10, includeStoreId: true },
    ],
    expectedError: {
      code: 502,
      message: (storeId) => `[Inventory] HTTP 400: seller_id: 93, store_id: ${storeId}, product_id: 5395748353 not found`,
    },
    expectedProducts: [
      { product_id: 9000000, qty: 80, remain_qty: 0 },
      { product_id: -1, qty: 10, remain_qty: 0 },
      { product_id: -1, qty: 10, remain_qty: 0 },
    ],
    storeStatus: undefined,
  };
}

function createTc05Data() {
  return {
    seedProducts: [
      product(9333, { price_flashsale: 99, qty: 2000, qty_limit: 8 }),
      product(5333, { product_code: '', price_flashsale: -1, qty: 88, qty_limit: 0 }),
    ],
    increments: [
      { product_id: 9333, qty: 0, includeStoreId: true },
      { product_id: 5333, qty: 0, includeStoreId: true },
    ],
    expectedRemainQty: (snapshot, increment) => (
      snapshot.price_flashsale > 0
        ? snapshot.qty_limit + increment.qty
        : snapshot.qty + increment.qty
    ),
    inventoryMode: 'unchanged',
    storeStatus: undefined,
  };
}

function createTc07Data() {
  return {
    seedProducts: [product(9000001)],
    increments: [
      { product_id: 9000001, qty: 10, includeStoreId: true },
      { product_id: 9000001, qty: 80, includeStoreId: true },
    ],
    expectedError: {
      code: 400,
      message: 'Request contains duplicate group: seller_id, store_id, and product_id',
    },
    storeStatus: undefined,
  };
}

function createTc08Data() {
  return {
    seedProducts: [
      product(9000002, { price_flashsale: 99, qty: 2000, qty_limit: 0 }),
      product(5000002, { product_code: '', price_flashsale: -1, qty: 88, qty_limit: 0 }),
    ],
    increments: [
      { product_id: 9000002, qty: 88, includeStoreId: true },
      { product_id: 5000002, qty: 99, includeStoreId: true },
    ],
    expectedRemainQty: (snapshot, increment) => (
      snapshot.price_flashsale > 0
        ? snapshot.qty_limit + increment.qty
        : snapshot.qty + increment.qty
    ),
    inventoryMode: 'mixed',
    storeStatus: 0,
  };
}

function createTc09Data() {
  return {
    seedProducts: [
      product(9000003, { price_flashsale: 99, qty: 2000, qty_limit: 0 }),
      product(5000003, { product_code: '', price_flashsale: -1, qty: 88, qty_limit: 0 }),
    ],
    increments: [
      { product_id: 9000003, qty: 20, includeStoreId: true },
      { product_id: 5000003, qty: -2, includeStoreId: true },
    ],
    expectedError: {
      code: 400,
      message: "Key: 'AdjustQtyReq.Products[1].Qty' Error:Field validation for 'Qty' failed on the 'gte' tag",
    },
    storeStatus: undefined,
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
};
