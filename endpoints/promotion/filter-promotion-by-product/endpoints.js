const env = process.env.env || 'uat';

// Promotion service (hpc-proxy) lives on a THIRD distinct hostname pattern
// within lotussphoenix.com, separate from both the companystore one
// (core-company-api.${env}-ngw.lotussphoenix.com, see
// endpoints/cominv/get-stores/endpoints.js) and the uso/sso services
// (amaze-x.com): this one is ${env}-hpc-proxy.lotussphoenix.com.
// Confirmed from the QA spec sheet (Jira AZP-15476) for the UAT
// environment only -- the dev host has NOT been confirmed to exist, so
// run this suite with env=uat until it has.
const PROMOTION_ENDPOINTS = {
  createPromoUrl: `http://${env}-hpc-proxy.lotussphoenix.com/hpc-proxy/promotion/create_promo`,
  updatePromoUrl: `http://${env}-hpc-proxy.lotussphoenix.com/hpc-proxy/promotion/update_promo`,
  filterPromotionByProductUrl: `http://${env}-hpc-proxy.lotussphoenix.com/hpc-proxy/promotion/filter_promotion_by_product`,
};

module.exports = {
  PROMOTION_ENDPOINTS,
};
