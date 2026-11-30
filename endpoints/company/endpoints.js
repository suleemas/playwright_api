const env = process.env.env || 'dev';

const HOST_SUFFIXES = {
  lotus: 'lotussphoenix.com',
  amaze: 'amaze-x.com',
};

function getCompanyStoreEndpoints(hostOverride) {
  const host = hostOverride || process.env.COMPANY_STORE_HOST;
  if (!host || !Object.hasOwn(HOST_SUFFIXES, host)) {
    throw new Error(
      'CompanyStore host is not configured. Set COMPANY_STORE_HOST to "lotus" or "amaze".',
    );
  }

  const baseUrl = `http://core-company-api.${env}-ngw.${HOST_SUFFIXES[host]}`;
  return {
    updateProductPropertyUrl: `${baseUrl}/companystore/update_product_property`,
    getProductPropertyUrl: `${baseUrl}/companystore/get_product_property`,
    registerStoreUrl: `${baseUrl}/companystore/v2/register_store`,
    registerStoreBatchUrl: `${baseUrl}/companystore/v2/register_store_batch`,
    mergeStoreBatchUrl: `${baseUrl}/companystore/v2/merge_store_batch`,
    updateStoreUrl: `${baseUrl}/companystore/v2/update_store`,
    getStoresUrl: `${baseUrl}/companystore/v2/get_stores`,
    checkStockUrl: `${baseUrl}/companystore/v2/check_stock`,
    getStoreProductIdUrl: `${baseUrl}/companystore/get_store_product_id`,
    getStoreProductCodeUrl: `${baseUrl}/companystore/get_store_product_code`,
    addProductsStoreUrl: `${baseUrl}/companystore/add_products_store`,
    getStoreProductsUrl: `${baseUrl}/companystore/get_store_products`,
    getProductDetailUrl: `${baseUrl}/companystore/get_product_detail`,
    increaseQtyUrl: `${baseUrl}/companystore/increase_qty`,
    decreaseQtyUrl: `${baseUrl}/companystore/decrease_qty`,
    refresh1688InventoryUrl: `http://1688-product-adapter-api.${env}-ngw.amaze-x.com/v1/1688/inventories/refresh`,
  };
}

module.exports = { getCompanyStoreEndpoints };
