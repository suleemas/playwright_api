const sellerId = 95;
const selectedStore = 'selected';
const selectedStore2 = 'selected2';
const productCode = (index) => `{{product_code${index}}}`;

const externalProductCodes = [
  '765532413725-5271701685036',
  '771644491491-5800615751560',
  '765532413725-5271701685031',
  '765532413725-5271701685032',
  '1035612155030-6218734931313',
  '1001415981266-5989010353243',
  '1001415981266-5989010353241',
  '1001415981266-5989010353240',
  '787483454434-5374536428294',
  '787483454434-5374536428248',
  '787483454434-5905754811793',
  '601943992478-4913815657663',
  '787483454434-5374536428271',
  '787483454434-5905754811790',
  '787483454434-5374536428267',
  '787483454434-5374536428278',
  '787483454434-5374536428287',
  '787483454434-5374536428293',
];

function createProduct(productId, code, overrides = {}) {
  return {
    product_id: productId,
    product_code: code,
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

function thirdPartyProduct(productId, codeIndex, overrides = {}) {
  return createProduct(productId, productCode(codeIndex), overrides);
}

function regularProduct(productId, code, overrides = {}) {
  return createProduct(productId, code, {
    price_base: 11,
    price_sale: 5,
    price_flashsale: 0,
    qty: 33,
    qty_original: 880,
    qty_limit: 888,
    qty_limit_original: 881,
    ...overrides,
  });
}

function snapshot(productId, storeId = selectedStore, source, snapshotKey) {
  return { productId, storeId, source, snapshotKey };
}

function expectedProduct(productId, snapshotKey, mode, qtyFrom, qtyOriginalFrom, children = []) {
  return {
    productId,
    snapshotKey,
    mode,
    qtyFrom,
    qtyOriginalFrom,
    children,
  };
}

function expectedChild(productId, snapshotKey, mode, qtyFrom, qtyOriginalFrom) {
  return { productId, snapshotKey, mode, qtyFrom, qtyOriginalFrom };
}

// const registerStore = {
//   store_id: 28073,
//   seller_id: 95,
//   company_id: 95,
//   store_code: '',
//   name_th: '',
//   name_en: '',
//   trade_country: '',
//   trade_timezone: '',
//   delivery_types: [
//     {
//       id: 1,
//       name: 'odm',
//       trade_radius: 3,
//       trade_postcode: ['73140'],
//       trade_subdistrict: [],
//       trade_area: [],
//       payment_types: [],
//       status: 1,
//       is_polygon: 0,
//     },
//   ],
//   lat: 13.860118,
//   lon: 100.700016,
//   address: 'เลขที่ 153 ถ.เลียบคลองสอง แขวงบางชัน เขตคลองสามวา  กรุงเทพมหานคร 10510',
//   trade_code: '',
//   trade_name: '',
//   trade_zipcode: '10510',
//   trade_district: 'คลองสามวา',
//   trade_subdistrict: 'คลองสามวา',
//   status: 0,
//   first_open_at: '0000-00-00 00:00:00',
//   created_at: '2025-01-01 00:00:00',
//   updated_at: '2025-01-01 00:00:00',
//   supportPhoneNumber: '',
//   state: '',
//   storeEmail: '',
//   delivery_hours: '',
//   street: '',
//   name_rider_app: '',
//   cdb1: 0,
//   cdb2: 0,
//   cdb3: 0,
//   distance: 100000,
// };

const scenarios = [
  {
    title: 'TC_01: Verify check_stock API: Successful. Sending a request to a 3rd party. / have child_products',
    storeSelection: 'withCode',
    checkStockATid: 'ABFsads1',
    thirdPartyProductIds: [606060, 707070, 808080, 909090],
    seedProducts: [
      thirdPartyProduct(606060, 1, { qty_original: 1111 }),
      thirdPartyProduct(707070, 2, {
        price_base: 11,
        price_sale: 5,
        price_flashsale: 88,
        qty: 33,
        qty_original: 2222,
        qty_limit: 777,
        qty_limit_original: 771,
      }),
      thirdPartyProduct(808080, 3, {
        price_base: 11,
        price_sale: 5,
        price_flashsale: 0,
        qty: 33,
        qty_original: 3333,
        qty_limit: 888,
        qty_limit_original: 881,
      }),
      thirdPartyProduct(909090, 4, {
        price_base: 11,
        price_sale: 5,
        price_flashsale: -1,
        qty: 33,
        qty_original: 4444,
        qty_limit: 99,
        qty_limit_original: 991,
      }),
    ],
    snapshots: [
      snapshot(606060),
      snapshot(707070),
      snapshot(808080, selectedStore, 'CompanystoreGateway'),
      snapshot(909090, selectedStore, 'CompanystoreGateway'),
    ],
    checkStockProducts: [
      { product_id: 606060, seller_id: sellerId, storeId: selectedStore, child_products: [707070] },
      { product_id: 808080, seller_id: sellerId, storeId: selectedStore, child_products: [909090] },
    ],
    expectedProducts: [
      expectedProduct(606060, 1, 'thirdParty', 'snapshot.qty_limit', 'snapshot.qty_limit_original', [
        expectedChild(707070, 2, 'thirdParty', 'snapshot.qty_limit', 'snapshot.qty_limit_original'),
      ]),
      expectedProduct(808080, 3, 'thirdParty', 'adapter.qty', 'snapshot.qty_original', [
        expectedChild(909090, 4, 'thirdParty', 'adapter.qty', 'snapshot.qty_original'),
      ]),
    ],
  },
  {
    title: 'TC_01: Verify check_stock API: Successful. Sending a request to a 3rd party. / No have child_products',
    storeSelection: 'withCode',
    checkStockATid: 'trewq1231212133',
    thirdPartyProductIds: [606060, 808080],
    seedProducts: [
      thirdPartyProduct(606060, 1, { qty_original: 660 }),
      thirdPartyProduct(808080, 2, {
        price_base: 11,
        price_sale: 5,
        price_flashsale: 0,
        qty: 33,
        qty_original: 880,
        qty_limit: 888,
        qty_limit_original: 881,
      }),
    ],
    snapshots: [
      snapshot(606060),
      snapshot(808080, selectedStore, 'CompanystoreGateway', 3),
    ],
    checkStockProducts: [
      { product_id: 606060, seller_id: sellerId, storeId: selectedStore },
      { product_id: 808080, seller_id: sellerId, storeId: selectedStore },
    ],
    expectedProducts: [
      expectedProduct(606060, 1, 'thirdParty', 'snapshot.qty_limit', 'snapshot.qty_limit_original'),
      expectedProduct(808080, 3, 'thirdParty', 'adapter.qty', 'snapshot.qty_original'),
    ],
  },
  {
    title: 'TC_02: Verify check_stock API success (no child_products, no 3rd party call) / Send store_code without product_code',
    storeSelection: 'withCode',
    checkStockATid: 'ABFdsadsa3',
    seedProducts: [
      createProduct(23213, '', { qty_original: 660 }),
      regularProduct(67867, 'sadsadsa', { status: 1 }),
    ],
    snapshots: [
      snapshot(23213),
      snapshot(67867, selectedStore, 'CompanystoreGateway', 3),
    ],
    checkStockProducts: [
      { product_id: 23213, seller_id: sellerId, storeId: selectedStore },
      { product_id: 67867, seller_id: sellerId, storeId: selectedStore },
    ],
    expectedProducts: [
      expectedProduct(23213, 1, 'snapshot', 'snapshot.qty_limit', 'snapshot.qty_limit_original'),
      expectedProduct(67867, 3, 'snapshot', 'snapshot.qty', 'snapshot.qty_original'),
    ],
  },
  {
    title: 'TC_02: Verify check_stock API success (no child_products, no 3rd party call) / without store_code send product_code',
    storeSelection: 'emptyCodeStore',
    checkStockATid: 'ABFsss4',
    // registerStore,
    seedProducts: [
      thirdPartyProduct(60606, 1, { qty_original: 660 }),
      thirdPartyProduct(70707, 2, {
        price_base: 11,
        price_sale: 5,
        price_flashsale: 0,
        qty: 33,
        qty_original: 880,
        qty_limit: 888,
        qty_limit_original: 881,
      }),
    ],
    snapshots: [
      snapshot(60606),
      snapshot(70707, selectedStore, 'CompanystoreGateway', 3),
    ],
    checkStockProducts: [
      { product_id: 60606, seller_id: sellerId, storeId: selectedStore },
      { product_id: 70707, seller_id: sellerId, storeId: selectedStore },
    ],
    expectedProducts: [
      expectedProduct(60606, 1, 'snapshot', 'snapshot.qty_limit', 'snapshot.qty_limit_original'),
      expectedProduct(70707, 3, 'snapshot', 'snapshot.qty', 'snapshot.qty_original'),
    ],
  },
  {
    title: 'TC_02: Verify check_stock API success (no child_products, no 3rd party call) / without store_code without product_code',
    storeSelection: 'emptyCodeStore',
    checkStockATid: 'ABFwdwqdw5',
    seedProducts: [
      createProduct(232133, '', { qty_original: 660 }),
      regularProduct(678676, 'sadsadsa'),
    ],
    snapshots: [
      snapshot(232133),
      snapshot(678676, selectedStore, 'CompanystoreGateway', 3),
    ],
    checkStockProducts: [
      { product_id: 232133, seller_id: sellerId, storeId: selectedStore },
      { product_id: 678676, seller_id: sellerId, storeId: selectedStore },
    ],
    expectedProducts: [
      expectedProduct(232133, 1, 'snapshot', 'snapshot.qty_limit', 'snapshot.qty_limit_original'),
      expectedProduct(678676, 3, 'snapshot', 'snapshot.qty', 'snapshot.qty_original'),
    ],
  },
  {
    title: 'TC_03: Verify check_stock API success (with child_products, no 3rd party call AND 3rd party call) / Product without store_code but child_products send product_code',
    storeSelection: 'emptyCodeStore',
    checkStockATid: 'ABFsadsadas6',
    seedProducts: [
      thirdPartyProduct(60606, 1, { qty_original: 660 }),
      thirdPartyProduct(70707, 2, {
        price_base: 11,
        price_sale: 5,
        price_flashsale: 88,
        qty: 33,
        qty_original: 770,
        qty_limit: 777,
        qty_limit_original: 771,
      }),
      thirdPartyProduct(80808, 3, {
        price_base: 11,
        price_sale: 5,
        price_flashsale: 0,
        qty: 33,
        qty_original: 880,
        qty_limit: 888,
        qty_limit_original: 881,
      }),
      thirdPartyProduct(90909, 4, {
        price_base: 11,
        price_sale: 5,
        price_flashsale: -1,
        qty: 33,
        qty_original: 990,
        qty_limit: 99,
        qty_limit_original: 991,
      }),
    ],
    snapshots: [
      snapshot(60606),
      snapshot(70707, selectedStore, 'CompanystoreGateway'),
      snapshot(80808, selectedStore, 'CompanystoreGateway'),
      snapshot(90909, selectedStore, 'CompanystoreGateway'),
    ],
    checkStockProducts: [
      { product_id: 60606, seller_id: sellerId, storeId: selectedStore, child_products: [70707] },
      { product_id: 80808, seller_id: sellerId, storeId: selectedStore, child_products: [90909] },
    ],
    expectedProducts: [
      expectedProduct(60606, 1, 'snapshot', 'snapshot.qty_limit', 'snapshot.qty_limit_original', [
        expectedChild(70707, 2, 'snapshot', 'snapshot.qty_limit', 'snapshot.qty_limit_original'),
      ]),
      expectedProduct(80808, 3, 'snapshot', 'snapshot.qty', 'snapshot.qty_original', [
        expectedChild(90909, 4, 'snapshot', 'snapshot.qty', 'snapshot.qty_original'),
      ]),
    ],
  },
  {
    title: 'TC_03: Verify check_stock API success (with child_products, no 3rd party call AND 3rd party call) / Product without product_code but child_products send product_code',
    storeSelection: 'withCode',
    checkStockATid: 'ABFsgfdgfdg7',
    thirdPartyProductIds: [70707, 90909],
    seedProducts: [
      createProduct(23213, '', { qty_original: 660 }),
      thirdPartyProduct(70707, 2, {
        price_base: 11,
        price_sale: 5,
        price_flashsale: 88,
        qty: 33,
        qty_original: 770,
        qty_limit: 777,
        qty_limit_original: 771,
      }),
      regularProduct(67867, 'sadsadsa', { qty_original: 880 }),
      thirdPartyProduct(90909, 4, {
        price_base: 11,
        price_sale: 5,
        price_flashsale: -1,
        qty: 33,
        qty_original: 990,
        qty_limit: 99,
        qty_limit_original: 991,
      }),
    ],
    snapshots: [
      snapshot(23213),
      snapshot(70707, selectedStore, 'CompanystoreGateway'),
      snapshot(67867, selectedStore, 'CompanystoreGateway'),
      snapshot(90909, selectedStore, 'CompanystoreGateway'),
    ],
    checkStockProducts: [
      { product_id: 23213, seller_id: sellerId, storeId: selectedStore, child_products: [70707] },
      { product_id: 90909, seller_id: sellerId, storeId: selectedStore, child_products: [67867] },
    ],
    expectedProducts: [
      expectedProduct(23213, 1, 'snapshot', 'snapshot.qty_limit', 'snapshot.qty_limit_original', [
        expectedChild(70707, 2, 'thirdParty', 'snapshot.qty_limit', 'snapshot.qty_limit_original'),
      ]),
      expectedProduct(90909, 4, 'thirdParty', 'adapter.qty', 'snapshot.qty_original', [
        expectedChild(67867, 3, 'snapshot', 'snapshot.qty', 'snapshot.qty_original'),
      ]),
    ],
  },
  {
    title: 'TC_03: Verify check_stock API success (with child_products, no 3rd party call AND 3rd party call) / Product without store_code and without product_code but child_products send product_code',
    storeSelection: 'emptyCodeStore',
    checkStockATid: 'ABFjhgkgf8',
    seedProducts: [
      createProduct(23213, '', { qty_original: 660 }),
      thirdPartyProduct(70707, 2, {
        price_base: 11,
        price_sale: 5,
        price_flashsale: 88,
        qty: 33,
        qty_original: 770,
        qty_limit: 777,
        qty_limit_original: 771,
      }),
    ],
    snapshots: [
      snapshot(23213),
      snapshot(70707, selectedStore, 'CompanystoreGateway'),
    ],
    checkStockProducts: [
      { product_id: 23213, seller_id: sellerId, storeId: selectedStore, child_products: [70707] },
    ],
    expectedProducts: [
      expectedProduct(23213, 1, 'snapshot', 'snapshot.qty_limit', 'snapshot.qty_limit_original', [
        expectedChild(70707, 2, 'snapshot', 'snapshot.qty_limit', 'snapshot.qty_limit_original'),
      ]),
    ],
  },
  {
    title: 'TC_03: Verify check_stock API success (with child_products, no 3rd party call AND 3rd party call) / Product without store_code and without product_code and child_products without product_code',
    storeSelection: 'emptyCodeStore',
    checkStockATid: 'ABFvjfdnjds9',
    seedProducts: [
      createProduct(23213, '', { qty_original: 660 }),
      regularProduct(67867, 'sadsadsa', {
        price_flashsale: 88,
        qty_original: 770,
        qty_limit: 777,
        qty_limit_original: 771,
      }),
    ],
    snapshots: [
      snapshot(23213),
      snapshot(67867, selectedStore, 'CompanystoreGateway'),
    ],
    checkStockProducts: [
      { product_id: 23213, seller_id: sellerId, storeId: selectedStore, child_products: [67867] },
    ],
    expectedProducts: [
      expectedProduct(23213, 1, 'snapshot', 'snapshot.qty_limit', 'snapshot.qty_limit_original', [
        expectedChild(67867, 2, 'snapshot', 'snapshot.qty_limit', 'snapshot.qty_limit_original'),
      ]),
    ],
  },
  {
    title: 'TC_04: 1 request contains 2 objects: same seller, same store, same product / Same seller, store, and product',
    storeSelection: 'withCode',
    checkStockATid: 'ABFwewqewq10',
    thirdPartyProductIds: [60606, 80808],
    seedProducts: [
      thirdPartyProduct(60606, 1, { qty_original: 660 }),
      regularProduct(80808, productCode(2), { qty_original: 880 }),
    ],
    snapshots: [
      snapshot(60606),
      snapshot(80808, selectedStore, 'CompanystoreGateway', 3),
    ],
    checkStockProducts: [
      { product_id: 60606, seller_id: sellerId, storeId: selectedStore, child_products: [80808] },
      { product_id: 60606, seller_id: sellerId, storeId: selectedStore, child_products: [80808] },
    ],
    expectedProducts: [
      expectedProduct(60606, 1, 'thirdParty', 'snapshot.qty_limit', 'snapshot.qty_limit_original', [
        expectedChild(80808, 3, 'thirdParty', 'adapter.qty', 'snapshot.qty_original'),
      ]),
      expectedProduct(60606, 1, 'thirdParty', 'snapshot.qty_limit', 'snapshot.qty_limit_original', [
        expectedChild(80808, 3, 'thirdParty', 'adapter.qty', 'snapshot.qty_original'),
      ]),
    ],
  },
  {
    title: 'TC_04: 1 request contains 2 objects: same seller, same store, same product / Same seller & product, different stores',
    storeSelection: 'withCode',
    checkStockATid: 'ABFwqdsdaad11',
    thirdPartyProductIds: [60606, 80808, 606060, 808080],
    seedProducts: [
      thirdPartyProduct(60606, 1, { qty: 1000, qty_original: 660, qty_limit: 11666 }),
      regularProduct(80808, productCode(3), { qty: 113, qty_original: 880, qty_limit: 1888 }),
    ],
    secondaryStoreProducts: [
      thirdPartyProduct(606060, 1, { qty_original: 660 }),
      regularProduct(808080, productCode(2), { qty_original: 880 }),
    ],
    secondaryStoreAfterSnapshots: 2,
    snapshots: [
      snapshot(60606),
      snapshot(80808),
      snapshot(606060, selectedStore2, 'CompanystoreGateway'),
      snapshot(808080, selectedStore2, 'CompanystoreGateway'),
    ],
    checkStockProducts: [
      { product_id: 60606, seller_id: sellerId, storeId: selectedStore, child_products: [80808] },
      { product_id: 606060, seller_id: sellerId, storeId: selectedStore2, child_products: [808080] },
    ],
    expectedProducts: [
      expectedProduct(60606, 1, 'thirdParty', 'snapshot.qty_limit', 'snapshot.qty_limit_original', [
        expectedChild(80808, 2, 'thirdParty', 'adapter.qty', 'snapshot.qty_original'),
      ]),
      expectedProduct(606060, 3, 'thirdParty', 'snapshot.qty_limit', 'snapshot.qty_limit_original', [
        expectedChild(808080, 4, 'thirdParty', 'adapter.qty', 'snapshot.qty_original'),
      ]),
    ],
  },
];

module.exports = {
  sellerId,
  externalProductCodes,
  // registerStore,
  scenarios,
};
