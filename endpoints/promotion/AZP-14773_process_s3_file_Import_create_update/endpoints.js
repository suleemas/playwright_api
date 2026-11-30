const env = process.env.env || 'uat';
const PROMOTION_BASE_URL = process.env.PROMOTION_API_BASE_URL || `http://core-promotion-api.${env}-ngw.lotussphoenix.com`;

const AZP_14773_PROMOTION_ENDPOINTS = {
  processS3FileUrl: `${PROMOTION_BASE_URL}/promotion/process_s3_file`,
  getS3JobStatusUrl: `${PROMOTION_BASE_URL}/promotion/get_s3_job_status`,
  getPromosUrl: `${PROMOTION_BASE_URL}/promotion/get_promos`,
  getPromoDetailUrl: `${PROMOTION_BASE_URL}/promotion/v2/get_promo_detail`,
};

module.exports = { AZP_14773_PROMOTION_ENDPOINTS };
