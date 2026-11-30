const env = (process.env.env || 'dev').toLowerCase();
const envSpecificService = `CORE_PROMOTION_SERVICE_${env.toUpperCase()}`;
const defaultBaseUrl = env === 'uat'
  ? 'http://core-promotion-api.uat-ngw.lotussphoenix.com'
  : env === 'dev'
    ? 'http://core-promotion-api.dev-ngw.lotussphoenix.com'
    : `http://core-promotion-api.${env}-ngw.amaze-x.com`;
const configuredBaseUrl =
  process.env[envSpecificService] ||
  process.env.CORE_PROMOTION_SERVICE ||
  defaultBaseUrl;
const baseUrl = configuredBaseUrl.replace(/\/+$/, '');
const envSpecificProxy = `CORE_PROMOTION_HPC_PROXY_${env.toUpperCase()}`;
const defaultProxyBaseUrl = `http://${env}-hpc-proxy.lotussphoenix.com/hpc-proxy`;
const configuredProxyBaseUrl =
  process.env[envSpecificProxy] ||
  process.env.CORE_PROMOTION_HPC_PROXY ||
  defaultProxyBaseUrl;
const proxyBaseUrl = configuredProxyBaseUrl.replace(/\/+$/, '');

function getPromotionEndpoints() {
  return {
    createPromoUrl: `${proxyBaseUrl}/promotion/create_promo`,
    reservePromoUrl: `${baseUrl}/promotion/reserve_promo/check`,
    updatePromoUrl: `${proxyBaseUrl}/promotion/update_promo`,
    getPromoDetailUrl: `${baseUrl}/promotion/v2/get_promo_detail`,
    queryProductsBadgeUrl: `${baseUrl}/promotion/query_products_badge`,
  };
}

module.exports = { getPromotionEndpoints };
