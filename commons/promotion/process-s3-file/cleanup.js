// Deactivates the promotions a create_multiple_promotion run created, so
// repeated runs don't pile up active promotions (some run until 2038, with
// coupons like ND80 / ONLINE-9997) on the shared environment. Not part of
// the QA sheet -- added on Fuji's request (2026-11-20).
//
// update_promo needs the WHOLE promotion, so each one is read back with
// v2/get_promo_detail and turned into an update_promo body with
// is_active: false. The detail response is not in update_promo's input
// format, so these conversions are applied:
//   - start_date/end_date: "YYYY-MM-DD hh:mm:ss" in UTC (e.g. a promotion
//     starting at 00:00 Bangkok reads "... 17:00:00" the day before) ->
//     "YYYYMMDDhhmmss" in Bangkok time (UTC+7), the format create/update
//     bodies use everywhere else in this repo.
//   - qty / usage_per_member / usage_per_cart / max_purchase_count /
//     brand_id: 4294967295 ("unset") -> -1, as create/update bodies send it.
//   - opt_item_out / is_active / is_coupon_template / is_single_coupon:
//     0/1 -> booleans.
//   - reference_id / group_id: dropped when unset; coupon_category_desc
//     (display text) dropped.
// Everything else (condition, value, coupon, badge, ...) is sent back as
// read. Afterwards every promotion is read again and must show
// is_active 0 -- so a conversion the service doesn't accept shows up as a
// clear cleanup failure instead of a silently active promotion.
const apiClient = require('./api-client');
const { UNSET_UINT32 } = require('./assertions');

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const MINUS_ONE_WHEN_UNSET = new Set(['qty', 'usage_per_member', 'usage_per_cart', 'max_purchase_count', 'brand_id']);
const BOOLEAN_FIELDS = new Set(['opt_item_out', 'is_active', 'is_coupon_template', 'is_single_coupon']);
const DROP_FIELDS = new Set(['coupon_category_desc']);
const DROP_WHEN_UNSET = new Set(['reference_id', 'group_id']);

function pad(n) {
  return String(n).padStart(2, '0');
}

function utcDetailDateToBangkokCompact(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(value || '');
  if (!m) throw new Error(`unexpected date format "${value}" (expected "YYYY-MM-DD hh:mm:ss")`);
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) + BANGKOK_OFFSET_MS);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`
    + `${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
}

function deactivateBodyFromDetail(promo) {
  const body = {};
  Object.entries(promo).forEach(([key, value]) => {
    if (DROP_FIELDS.has(key)) return;
    if (DROP_WHEN_UNSET.has(key) && value === UNSET_UINT32) return;
    if (MINUS_ONE_WHEN_UNSET.has(key)) {
      body[key] = value === UNSET_UINT32 ? -1 : value;
    } else if (BOOLEAN_FIELDS.has(key)) {
      body[key] = Boolean(value);
    } else {
      body[key] = value;
    }
  });
  body.start_date = utcDetailDateToBangkokCompact(promo.start_date);
  body.end_date = utcDetailDateToBangkokCompact(promo.end_date);
  body.is_active = false;
  return body;
}

// Returns a list of problems (empty = every promotion is now inactive).
// Never throws, so the caller can still report the test's own failure.
async function deactivatePromotions(request, sellerId, promotionIds, label) {
  const problems = [];
  if (promotionIds.length === 0) return problems;

  let promos;
  try {
    const { responseBody } = await apiClient.getPromoDetail(request, sellerId, promotionIds);
    promos = ((responseBody.data && responseBody.data.promotions) || []).map((entry) => entry.promotion || {});
  } catch (err) {
    return [`get_promo_detail before cleanup failed: ${err.message}`];
  }

  for (const promo of promos) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const { response, responseBody } = await apiClient.updatePromo(request, sellerId, {
        ...deactivateBodyFromDetail(promo),
        promotion_id: promo.promotion_id,
      });
      if (response.status() !== 200 || responseBody.code !== 'success') {
        problems.push(`update_promo ${promo.promotion_id}: HTTP ${response.status()} ${JSON.stringify(responseBody)}`);
      }
    } catch (err) {
      problems.push(`update_promo ${promo.promotion_id}: ${err.message}`);
    }
  }

  try {
    const { responseBody } = await apiClient.getPromoDetail(request, sellerId, promotionIds);
    const after = ((responseBody.data && responseBody.data.promotions) || []).map((entry) => entry.promotion || {});
    after.filter((promo) => promo.is_active !== 0).forEach((promo) => {
      problems.push(`promotion_id ${promo.promotion_id} is still active after cleanup (is_active ${promo.is_active})`);
    });
  } catch (err) {
    problems.push(`get_promo_detail after cleanup failed: ${err.message}`);
  }

  console.log(
    `[${label}] cleanup of promotion_ids [${promotionIds.join(', ')}]: `
      + (problems.length ? `${problems.length} problem(s)` : 'all inactive'),
  );
  return problems;
}

module.exports = {
  deactivatePromotions,
  deactivateBodyFromDetail,
  utcDetailDateToBangkokCompact,
};
