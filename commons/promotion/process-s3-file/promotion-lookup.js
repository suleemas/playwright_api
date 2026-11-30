// Look up promotions a job reported by promotion_id: get_promos (filter
// promotion_id) for each one, then one v2/get_promo_detail for all of them.
// Used by create_multiple_promotion / update_multiple_promotion, whose job
// response lists the promotion_ids it created/updated.
const { test } = require('@playwright/test');
const apiClient = require('./api-client');
const { expectPromotionsFound, expectPromoDetailsReturned } = require('./assertions');

async function verifyPromotionsById(request, { sellerId, promotionIds, label }) {
  for (const promotionId of promotionIds) {
    // eslint-disable-next-line no-await-in-loop
    await test.step(`get_promos promotion_id ${promotionId}`, async () => {
      const res = await apiClient.getPromos(request, sellerId, { filter: { promotion_id: promotionId } });
      expectPromotionsFound(res.response, res.responseBody, { sellerId, match: { promotion_id: promotionId } }, `${label} get_promos(${promotionId})`);
    });
  }
  return test.step(`v2/get_promo_detail [${promotionIds.join(', ')}]`, async () => {
    const res = await apiClient.getPromoDetail(request, sellerId, promotionIds);
    return expectPromoDetailsReturned(res.response, res.responseBody, { sellerId, promotionIds }, `${label} get_promo_detail`);
  });
}

module.exports = { verifyPromotionsById };
