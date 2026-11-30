const registerStoreData = require('./company-check-stock-register-data.json');

const seller2Products = [
  {
    product_id: 1,
    product_code: '51230180',
    price_base: 23,
    price_sale: 23,
    qty: 90,
    status: 1,
  },
  {
    product_id: 2,
    product_code: '51460598',
    price_base: 30,
    price_sale: 30,
    qty: 10,
    status: 1,
  },
  {
    product_id: 3,
    product_code: '20147902',
    price_base: 130,
    price_sale: 130,
    qty: 190,
    status: 1,
  },
];
const seller2ProductIds = seller2Products.map(({ product_id }) => product_id);
const seller2NoChildCheckStockProducts = seller2ProductIds.map((product_id) => ({ product_id }));
const seller2ProductsWithoutProductCode = seller2Products.map((product) => ({
  ...product,
  product_code: '',
}));
const seller2ProductsWithFirstProductCodeEmpty = seller2Products.map((product) => ({
  ...product,
  product_code: product.product_id === 1 ? '' : product.product_code,
}));
const seller2MixedCodeExpectedProducts = seller2Products.map((product) => {
  const productCode = product.product_id === 1 ? '' : product.product_code;
  return {
    productId: product.product_id,
    productCode,
    qty: product.product_id === 1 ? product.qty : 9999,
  };
});

const seller3StoreOneProducts = seller2Products.slice(0, 2);
const seller3StoreTwoProducts = [
  {
    ...seller2Products[0],
    product_id: 3,
  },
  {
    ...seller2Products[1],
    product_id: 4,
  },
];

module.exports = {
  registerStores: registerStoreData,
  seller2: {
    sellerId: 92,
    products: seller2Products,
    cases: [
      {
        title: 'TC_01 : To verify check_stock API async=0 incase seller 2 happy case',
        storeLookup: { store_id: 4403 },
        storeLookupSellerHeader: '92',
        expectedLookupSellerId: 92,
        asyncMode: 0,
        checkStockATidSuffix: '-check',
        preSyncProductIds: [1, 2, 3],
        checkStockProducts: [
          {
            product_id: 1,
            child_products: [2, 3],
          },
        ],
        checkStockExpected: {
          products: [
            {
              productId: 1,
              qty: 9999,
              children: [
                { productId: 2, qty: 9999 },
                { productId: 3, qty: 9999 },
              ],
            },
          ],
        },
        postSyncProducts: [
          { productId: 2, qty: 9999 },
          { productId: 3, qty: 9999 },
        ],
      },
      {
        title: 'TC_02: Verify check_stock API: Successful. Sending a request to a 3rd party. / No have child_products',
        storeLookup: { store_id: 4403 },
        storeLookupSellerHeader: '92',
        expectedLookupSellerId: 92,
        asyncMode: 0,
        preSyncProductIds: seller2ProductIds,
        checkStockProducts: seller2NoChildCheckStockProducts,
        checkStockExpected: {
          products: seller2Products.map(({ product_id }) => ({
            productId: product_id,
            qty: 9999,
            noChildProducts: true,
          })),
        },
        postSyncProducts: seller2Products.map(({ product_id }) => ({
          productId: product_id,
          qty: 9999,
        })),
      },
      {
        title: 'TC_03: Verify check_stock API success (no child_products, no 3rd party call) / Send store_code without product_code',
        storeLookup: { store_id: 4403 },
        storeLookupSellerHeader: '92',
        expectedLookupSellerId: 92,
        asyncMode: 0,
        seedProducts: seller2ProductsWithoutProductCode,
        preSyncProductIds: seller2ProductIds,
        checkStockProducts: seller2NoChildCheckStockProducts,
        checkStockExpected: {
          products: seller2Products.map(({ product_id, qty }) => ({
            productId: product_id,
            productCode: '',
            qty,
            noChildProducts: true,
          })),
        },
        postSyncProducts: seller2Products.map(({ product_id, qty }) => ({
          productId: product_id,
          productCode: '',
          qty,
        })),
      },
      {
        title: 'TC_04: Verify check_stock API success with mixed product_code / product 1 without code, products 2 and 3 sync from 3rd party',
        storeLookup: { store_id: 4403 },
        storeLookupSellerHeader: '92',
        expectedLookupSellerId: 92,
        asyncMode: 0,
        seedProducts: seller2ProductsWithFirstProductCodeEmpty,
        preSyncProductIds: seller2ProductIds,
        checkStockProducts: seller2NoChildCheckStockProducts,
        checkStockExpected: {
          products: seller2MixedCodeExpectedProducts.map((product) => ({
            ...product,
            noChildProducts: true,
          })),
        },
        postSyncProducts: seller2MixedCodeExpectedProducts,
      },
    ],
  },
  seller3: {
    sellerId: 93,
    cases: [
      {
        title: 'TC_01 : Verify check_stock API can process successfully incase async = 0 and use store code exists in AdditionalStoreConfigList.',
        firstStoreLookup: { store_id: 11 },
        firstLookupSellerHeader: '93',
        expectedFirstLookupSellerId: 93,
        secondStoreLookup: { store_id: 639 },
        secondLookupSellerHeader: 'responseSellerId',
        expectedSecondLookupSellerId: 93,
        asyncMode: 0,
        preSyncProducts: [
          { productId: 1, storeNumber: 1 },
          { productId: 2, storeNumber: 1 },
          { productId: 3, storeNumber: 2 },
          { productId: 4, storeNumber: 2 },
        ],
        checkStockProducts: [
          { product_id: 1, storeNumber: 1, child_products: [2] },
          { product_id: 3, storeNumber: 2, child_products: [4] },
        ],
        checkStockExpected: {
          products: [
            {
              productId: 1,
              storeNumber: 1,
              qty: 90,
              children: [{ productId: 2, qty: 10 }],
            },
            {
              productId: 3,
              storeNumber: 2,
              qty: 9999,
              children: [{ productId: 4, qty: 9999 }],
            },
          ],
        },
        postSyncProducts: [
          { productId: 1, storeNumber: 1, qty: 90 },
          { productId: 2, storeNumber: 1, qty: 10 },
          { productId: 3, storeNumber: 2, qty: 9999 },
          { productId: 4, storeNumber: 2, qty: 9999 },
        ],
      },
    ],
  },
  productsByStore: {
    1: seller3StoreOneProducts,
    2: seller3StoreTwoProducts,
  },
};
