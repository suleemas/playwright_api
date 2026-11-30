function incrementProductId(initialValue, increment) {
  const storedProductId = process.env.product_id;
  const productId = storedProductId
    ? Number(storedProductId) + increment
    : initialValue;

  if (!Number.isSafeInteger(productId) || productId < 0) {
    throw new Error(`Invalid product_id state: "${storedProductId}"`);
  }

  process.env.product_id = String(productId);
  return productId;
}

function getCurrentProductId(fallback = 1) {
  const productId = process.env.product_id ? Number(process.env.product_id) : fallback;
  if (!Number.isSafeInteger(productId) || productId < 0) {
    throw new Error(`Invalid product_id state: "${process.env.product_id}"`);
  }
  return productId;
}

function uniqueProductProperties(productProperties) {
  const byProductId = new Map();
  productProperties
    .filter((product) => Object.hasOwn(product, 'product_id'))
    .forEach((product) => byProductId.set(product.product_id, product));
  return [...byProductId.values()];
}

function createTc01Data() {
  const productId = incrementProductId(2001, 3);
  const productProperties = [
    {
      product_id: productId,
      stock: 51,
      color: 'red',
      string1: 'some string',
      bool1: false,
      int1: 98267,
      double1: 926.4623,
      bool2: true,
      product_code: 324324,
    },
    { product_id: productId + 1, stock: 52 },
    {
      product_id: productId + 2,
      stock: 50,
      color: 'red',
      string1: 'some string',
    },
  ];

  return {
    productProperties,
    expectedItems: uniqueProductProperties(productProperties),
    productIds: [productId, productId + 1, productId + 2],
  };
}

function createTc03Data() {
  const productId = incrementProductId(1, 1);
  const productProperties = [{
    product_id: productId,
    stock: 50,
    color: 'red',
    string1: 'some string',
    bool1: false,
    int1: 98267,
    double1: 926.4623,
    bool2: true,
    product_code: 324324,
  }];

  return {
    productProperties,
    expectedItems: uniqueProductProperties(productProperties),
    productIds: [productId, 88888],
  };
}

function createTc09Data() {
  const productId = incrementProductId(2001, 1);
  const productProperties = [{
    product_id: productId,
    stock: 50,
    color: 'red',
    string1: 'some string',
    bool1: false,
    int1: 98267,
    double1: 926.4623,
    bool2: true,
    product_code: 324324,
  }];

  return {
    productProperties,
    expectedItems: uniqueProductProperties(productProperties),
    productIds: [productId, productId],
  };
}

module.exports = {
  createTc01Data,
  createTc03Data,
  createTc09Data,
  getCurrentProductId,
  uniqueProductProperties,
};
