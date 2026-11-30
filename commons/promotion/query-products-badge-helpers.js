function asNumber(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new Error(`Promotion response is missing numeric ${label}`);
  }
  return number;
}

function numberOrZero(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function getPromotionVariables(promotion, suffix, productIds, includeExcludeStoreId) {
  const condition = promotion.condition?.[0] || {};
  const value = promotion.value?.[0] || {};
  const badge = promotion.badge?.[0] || {};
  const metadata = promotion.promotion_metadata || {};
  const firstProductId = productIds[0] === undefined
    ? ''
    : asNumber(productIds[0], 'first product ID');
  const secondProductId = productIds[1] === undefined
    ? ''
    : asNumber(productIds[1], 'second product ID');
  const badgeId = badge.badge_id
    ? asNumber(badge.badge_id, 'badge ID')
    : '';
  const variables = {
    [`qa_hpc_promotion_id${suffix}`]: asNumber(promotion.promotion_id, 'promotion ID'),
    [`qa_hpc_seller_id${suffix}`]: asNumber(promotion.seller_id, 'seller ID'),
    [`qa_hpc_promotion_template${suffix}`]: promotion.promotion_template || '',
    [`qa_hpc_promotion_name${suffix}`]: promotion.promotion_name || '',
    [`qa_hpc_badge_id${suffix}`]: badgeId,
    [`qa_hpc_product_ids${suffix}`]: JSON.stringify(productIds),
    [`qa_hpc_first_product_id${suffix}`]: firstProductId,
    [`qa_hpc_second_product_id${suffix}`]: secondProductId,
    [`qa_hpc_condition_item_qty${suffix}`]: numberOrZero(condition.condition_item_qty),
    [`qa_hpc_condition_total_bill_price${suffix}`]: numberOrZero(
      condition.condition_total_bill_price,
    ),
    [`qa_hpc_value_bill_discount${suffix}`]: numberOrZero(value.bill_discount),
    [`qa_hpc_value_stamp_earn${suffix}`]: numberOrZero(value.stamp_earn),
    [`qa_hpc_value_fix_product_price${suffix}`]: numberOrZero(value.fix_product_price),
    [`qa_hpc_label_th${suffix}`]: metadata.promotion_label_th || '',
    [`qa_hpc_condition_th${suffix}`]: metadata.promotion_condition_th || '',
    [`qa_hpc_description_th${suffix}`]: metadata.promotion_description_th || '',
    [`qa_hpc_label_en${suffix}`]: metadata.promotion_label_en || '',
    [`qa_hpc_condition_en${suffix}`]: metadata.promotion_condition_en || '',
    [`qa_hpc_description_en${suffix}`]: metadata.promotion_description_en || '',
  };

  if (includeExcludeStoreId) {
    const excludeStoreId = promotion.exclude_store_id?.[0];
    variables[`qa_hpc_exclude_store_id${suffix}`] = excludeStoreId === undefined
      ? ''
      : asNumber(excludeStoreId, 'excluded store ID');
  }

  return variables;
}

function variablesFromCreateResponse(body, suffix = '', useConditionProductIds = false) {
  const promotion = body?.data?.promotion;
  if (!promotion || typeof promotion !== 'object') {
    throw new Error(
      `Create response did not contain data.promotion for suffix ${suffix || '(none)'}`,
    );
  }

  const badgeProductIds = body.data.badge?.product_id;
  const productIds = useConditionProductIds
    ? promotion.condition?.[0]?.condition_item_list || []
    : Array.isArray(badgeProductIds)
      ? badgeProductIds
      : promotion.condition?.[0]?.condition_item_list || [];

  return getPromotionVariables(promotion, suffix, productIds, true);
}

function variablesFromPromoDetailResponse(body, suffix = '') {
  const promotion = body?.data?.promotions?.[0]?.promotion;
  if (!promotion || typeof promotion !== 'object') {
    throw new Error(
      'Get promotion detail response did not contain data.promotions[0].promotion'
        + ` for suffix ${suffix || '(none)'}`,
    );
  }

  const productIds = promotion.condition?.[0]?.condition_item_list || [];
  return getPromotionVariables(promotion, suffix, productIds, false);
}

module.exports = {
  variablesFromCreateResponse,
  variablesFromPromoDetailResponse,
};
