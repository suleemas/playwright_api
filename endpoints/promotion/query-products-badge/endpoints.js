const env = process.env.env || 'uat';
const PROMOTION_BASE_URL = process.env.PROMOTION_API_BASE_URL || `http://core-promotion-api.${env}-ngw.lotussphoenix.com`;
const HPC_PROXY_BASE_URL = process.env.HPC_PROXY_BASE_URL || `http://${env}-hpc-proxy.lotussphoenix.com/hpc-proxy`;

const PROMOTION_BADGE_ENDPOINTS = {
  createPromoUrl: `${HPC_PROXY_BASE_URL}/promotion/create_promo`,
  updatePromoUrl: `${HPC_PROXY_BASE_URL}/promotion/update_promo`,
  getPromoDetailUrl: `${PROMOTION_BASE_URL}/promotion/v2/get_promo_detail`,
  queryProductsBadgeUrl: `${PROMOTION_BASE_URL}/promotion/query_products_badge`,
};

module.exports = { PROMOTION_BADGE_ENDPOINTS };
