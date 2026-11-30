const { getCompanyStoreEndpoints } = require('../../endpoints/company/endpoints');
const { setAssertionEndpoint } = require('../../report/expect-report');

const UPDATE_HEADERS = {
  'a-tid': 'PM-hpcproxy-0213-113025-84',
  'content-type': 'application/json',
  'seller-id': '93',
};

const GET_HEADERS = {
  'a-tid': 'PM-hpcproxy-0213-141031-30',
  'content-type': 'application/json',
  'seller-id': '93',
};

const REGISTER_STORE_HEADERS = {
  'a-tid': 'PM-hpcproxy-0211-092719-15',
  'content-type': 'application/json',
  'seller-id': '93',
};

const MERGE_STORE_HEADERS = {
  'a-tid': 'PM-hpcproxy-0214-130350-69',
  'content-type': 'application/json',
  'seller-id': '93',
};

const GET_STORES_HEADERS = {
  'a-tid': 'PM-hpcproxy-0211-152100-72',
  'content-type': 'application/json',
  'seller-id': '93',
};

function createPostmanATid() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  const timestamp = `${pad(now.getMonth() + 1)}${pad(now.getDate())}`
    + `-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const randomSuffix = `0000${Math.floor(Math.random() * 1000)}`.slice(-2);
  return `PM-hpcproxy-${timestamp}-${randomSuffix}`;
}

const UPDATE_STORE_HEADERS = {
  'a-tid': 'PM-hpcproxy-0211-170711-92',
  'content-type': 'application/json',
  'seller-id': '93',
};

async function postJson(request, url, headers, data) {
  const response = await request.post(url, { headers, data });
  const body = await response.json();
  setAssertionEndpoint(response, 'POST', { requestBody: data, responseBody: body });
  return { response, body };
}

async function updateProductProperty(request, productProperties) {
  const { updateProductPropertyUrl } = getCompanyStoreEndpoints();
  return postJson(request, updateProductPropertyUrl, UPDATE_HEADERS, {
    product_properties: productProperties,
  });
}

async function getProductProperty(request, productIds, sellerId = '93') {
  const { getProductPropertyUrl } = getCompanyStoreEndpoints();
  return postJson(request, getProductPropertyUrl, {
    ...GET_HEADERS,
    'seller-id': sellerId,
  }, { product_ids: productIds });
}

async function registerStore(request, store, sellerId = '93', extraHeaders = {}, host) {
  const { registerStoreUrl } = getCompanyStoreEndpoints(host);
  return postJson(request, registerStoreUrl, {
    ...REGISTER_STORE_HEADERS,
    'seller-id': String(sellerId),
    ...extraHeaders,
  }, store);
}

async function registerStoreBatch(request, stores, sellerId = '93') {
  const { registerStoreBatchUrl } = getCompanyStoreEndpoints();
  return postJson(request, registerStoreBatchUrl, {
    'a-tid': 'PM-hpcproxy-0211-092719-15',
    'content-type': 'application/json',
    'seller-id': String(sellerId),
  }, { stores });
}

async function mergeStoreBatch(request, stores, sellerId = '93') {
  const { mergeStoreBatchUrl } = getCompanyStoreEndpoints();
  return postJson(request, mergeStoreBatchUrl, {
    ...MERGE_STORE_HEADERS,
    'seller-id': sellerId,
  }, { stores });
}

async function updateStore(request, storeId, store, sellerId = '93') {
  const { updateStoreUrl } = getCompanyStoreEndpoints();
  return postJson(request, `${updateStoreUrl}/${storeId}`, {
    ...UPDATE_STORE_HEADERS,
    'seller-id': String(sellerId),
  }, store);
}

async function getStoresWithFilters(
  request,
  filters = {},
  sellerId = '93',
  extraHeaders = {},
  host,
) {
  const { getStoresUrl } = getCompanyStoreEndpoints(host);
  return postJson(request, getStoresUrl, {
    ...GET_STORES_HEADERS,
    'seller-id': String(sellerId),
    ...extraHeaders,
  }, filters);
}

async function getStoreProductIds(request, productCodes, sellerId = '93') {
  const { getStoreProductIdUrl } = getCompanyStoreEndpoints();
  return postJson(request, getStoreProductIdUrl, {
    'a-tid': `PM-hpcproxy-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    'content-type': 'application/json',
    'seller-id': String(sellerId),
  }, { product_codes: productCodes });
}

async function getStoreProductCodes(request, productIds, sellerId = '93', extraHeaders = {}) {
  const { getStoreProductCodeUrl } = getCompanyStoreEndpoints();
  return postJson(request, getStoreProductCodeUrl, {
    'a-tid': `PM-hpcproxy-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    'content-type': 'application/json',
    'seller-id': String(sellerId),
    ...extraHeaders,
  }, { product_ids: productIds });
}

async function getStores(request, storeId, includePagination = true, sellerId = '93') {
  const data = storeId === undefined
    ? includePagination
      ? { offset: 0, limit: 10 }
      : {}
    : includePagination
    ? { offset: 0, limit: 10, store_id: storeId }
    : { store_id: storeId };
  return getStoresWithFilters(request, data, sellerId);
}

async function addProductsStore(
  request,
  storeId,
  products,
  sellerId = '93',
  extraHeaders = {},
  host,
) {
  const { addProductsStoreUrl } = getCompanyStoreEndpoints(host);
  return postJson(request, addProductsStoreUrl, {
    'a-tid': 'PM-hpcproxy-0222-204151-30',
    'content-type': 'application/json',
    'seller-id': sellerId,
    'store-id': String(storeId),
    ...extraHeaders,
  }, { products });
}

async function getStoreProducts(request, storeId, productId, sellerId = '93', options = {}) {
  const { getStoreProductsUrl } = getCompanyStoreEndpoints(options.host);
  const headers = {
    'a-tid': options.aTid || 'PM-hpcproxy-0222-201913-30',
    'content-type': 'application/json',
    'seller-id': sellerId,
    'store-id': String(storeId),
  };
  if (options.source) headers.source = options.source;

  return postJson(request, getStoreProductsUrl, {
    ...headers,
  }, options.includePagination === false
    ? { product_id: productId }
    : { offset: 0, limit: 100, product_id: productId });
}

async function checkStock(
  request,
  products,
  aTid = createPostmanATid(),
  asyncMode = 0,
  host,
) {
  const { checkStockUrl } = getCompanyStoreEndpoints(host);
  const requestBody = { products };
  const result = await postJson(
    request,
    `${checkStockUrl}?async=${asyncMode}`,
    {
      'content-type': 'application/json',
      'a-tid': aTid,
    },
    requestBody,
  );
  return { ...result, requestBody };
}

async function refresh1688Inventory(request, externalProductCodes) {
  const { refresh1688InventoryUrl } = getCompanyStoreEndpoints();
  return postJson(request, refresh1688InventoryUrl, {
    'content-type': 'application/json',
  }, { external_product_codes: externalProductCodes });
}

async function getProductDetail(request, sellerId, storeId, productId) {
  const { getProductDetailUrl } = getCompanyStoreEndpoints();
  return postJson(request, getProductDetailUrl, {
    'a-tid': `PM-hpcproxy-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    'content-type': 'application/json',
  }, {
    seller_id: Number(sellerId),
    store_id: Number(storeId),
    product_id: Number(productId),
  });
}

async function increaseQty(request, products, headers = {}) {
  const { increaseQtyUrl } = getCompanyStoreEndpoints();
  return postJson(request, increaseQtyUrl, {
    'a-tid': `PM-hpcproxy-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    'content-type': 'application/json',
    'seller-id': '93',
    ...headers,
  }, { products });
}

async function decreaseQty(request, products, headers = {}) {
  const { decreaseQtyUrl } = getCompanyStoreEndpoints();
  return postJson(request, decreaseQtyUrl, {
    'a-tid': `PM-hpcproxy-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    'content-type': 'application/json',
    'seller-id': '93',
    ...headers,
  }, { products });
}

module.exports = {
  updateProductProperty,
  getProductProperty,
  registerStore,
  registerStoreBatch,
  mergeStoreBatch,
  updateStore,
  getStores,
  getStoresWithFilters,
  createPostmanATid,
  getStoreProductIds,
  getStoreProductCodes,
  addProductsStore,
  getStoreProducts,
  checkStock,
  refresh1688Inventory,
  getProductDetail,
  increaseQty,
  decreaseQty,
};
