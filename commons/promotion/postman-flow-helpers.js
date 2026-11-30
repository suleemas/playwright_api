const SENTINEL = 4294967295;

function pad(value, length = 2) {
  return String(value).padStart(length, '0');
}

function createPostmanATid(date = new Date()) {
  const timestamp = `${pad(date.getMonth() + 1)}${pad(date.getDate())}`
    + `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  const randomSuffix = `0000${Math.floor(Math.random() * 1000)}`.slice(-2);
  return `PM-hpcproxy-${timestamp}-${randomSuffix}`;
}

function createPromotionDates(now = new Date()) {
  const datePart = `${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const timePart = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const year = now.getFullYear();
  const startDate = new Date(year, now.getMonth(), now.getDate() - 1);

  return {
    qa_hpc_startDate: `${startDate.getFullYear()}${pad(startDate.getMonth() + 1)}${pad(startDate.getDate())}000000`,
    qa_hpc_endDate: `${year + 1}${datePart}${timePart}`,
  };
}

function createPromotionRequestVariables(variables = {}) {
  return {
    ...variables,
    collection_ATid: createPostmanATid(),
    ...createPromotionDates(),
  };
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function asNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new Error(`Expected a finite promotion value, received ${String(value)}`);
  }
  return number;
}

function couponFromPostmanVariable(variables, suffix) {
  let coupon = variables[`qa_hpc_coupon${suffix}`];
  if (coupon === undefined || coupon === null || coupon === '') return null;

  if (typeof coupon === 'string') {
    try {
      coupon = JSON.parse(coupon);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }

  return Array.isArray(coupon) ? coupon[0] || null : coupon;
}

function promotionContextFromResponse(body, suffix, response, postmanVariables = {}) {
  const promotion = body?.data?.promotion;
  if (!promotion || typeof promotion !== 'object') {
    const status = typeof response?.status === 'function' ? response.status() : 'unknown';
    const topLevelKeys = body && typeof body === 'object' ? Object.keys(body) : [];
    const dataKeys = body?.data && typeof body.data === 'object'
      ? Object.keys(body.data)
      : [];
    const message = body?.message || body?.error_message || body?.msg;
    const errors = body?.errors === undefined
      ? ''
      : `; errors=${JSON.stringify(body.errors).slice(0, 1000)}`;
    throw new Error(
      `Create response did not contain data.promotion for suffix ${suffix}`
        + ` (HTTP ${status}; code=${body?.code ?? 'missing'}; `
        + `data keys=${JSON.stringify(dataKeys)}; `
        + `top-level keys=${JSON.stringify(topLevelKeys)}`
        + `${message ? `; message=${String(message).slice(0, 500)}` : ''}${errors})`,
    );
  }

  const condition = asArray(promotion.condition)[0] || {};
  const value = asArray(promotion.value)[0] || {};
  const badge = body.data.badge || {};
  const metadata = promotion.promotion_metadata || {};
  const productIds = asArray(badge.product_id);
  const categoryIds = asArray(badge.category_id);
  const collectionIds = asArray(badge.collection_id);
  const conditionItemIds = asArray(condition.condition_item_list);
  const conditionCategoryIds = asArray(condition.condition_cat_list);
  const conditionCollectionIds = asArray(condition.condition_collection_list);
  const freeProductIds = asArray(value.free_item_list);
  const first = (items) => (items.length ? asNumber(items[0]) : '');
  const limitValue = (item) => (
    item === -1 || item === undefined || item === null ? SENTINEL : asNumber(item)
  );
  const promotionId = asNumber(promotion.promotion_id);
  const promotionTemplate = promotion.promotion_template;
  const promotionName = promotion.promotion_name;

  const variables = {
    [`qa_hpc_promotion_id${suffix}`]: promotionId,
    [`qa_hpc_seller_id${suffix}`]: asNumber(promotion.seller_id),
    [`qa_hpc_promotion_template${suffix}`]: promotionTemplate,
    [`qa_hpc_promotion_name${suffix}`]: promotionName,
    [`qa_hpc_add_promotion_item${suffix}`]: asNumber(promotion.add_promotion_item ?? 1),
    [`qa_hpc_usage_per_cart${suffix}`]: limitValue(promotion.usage_per_cart),
    [`qa_hpc_usage_per_member${suffix}`]: limitValue(promotion.usage_per_member),
    [`qa_hpc_qty_cap${suffix}`]: limitValue(promotion.qty),
    [`qa_hpc_product_ids${suffix}`]: productIds,
    [`qa_hpc_category_ids${suffix}`]: categoryIds,
    [`qa_hpc_collection_ids${suffix}`]: collectionIds,
    [`qa_hpc_first_product_id${suffix}`]: first(productIds),
    [`qa_hpc_second_product_id${suffix}`]: productIds.length > 1
      ? asNumber(productIds[1])
      : '',
    [`qa_hpc_first_category_id${suffix}`]: first(categoryIds),
    [`qa_hpc_first_collection_id${suffix}`]: first(collectionIds),
    [`qa_hpc_cond_item_list${suffix}`]: conditionItemIds,
    [`qa_hpc_cond_cat_list${suffix}`]: conditionCategoryIds,
    [`qa_hpc_cond_coll_list${suffix}`]: conditionCollectionIds,
    [`qa_hpc_first_cond_item_id${suffix}`]: first(conditionItemIds),
    [`qa_hpc_second_cond_item_id${suffix}`]: conditionItemIds.length > 1
      ? asNumber(conditionItemIds[1])
      : '',
    [`qa_hpc_first_cond_cat_id${suffix}`]: first(conditionCategoryIds),
    [`qa_hpc_first_cond_coll_id${suffix}`]: first(conditionCollectionIds),
    [`qa_hpc_condition_item_qty${suffix}`]: asNumber(condition.condition_item_qty || 0),
    [`qa_hpc_condition_item_price${suffix}`]: asNumber(condition.condition_item_price || 0),
    [`qa_hpc_condition_total_bill_price${suffix}`]: asNumber(
      condition.condition_total_bill_price || 0,
    ),
    [`qa_hpc_free_ids${suffix}`]: freeProductIds,
    [`qa_hpc_first_free_id${suffix}`]: first(freeProductIds),
    [`qa_hpc_free_item_qty${suffix}`]: asNumber(value.free_item_qty || 0),
    [`qa_hpc_value_bill_discount${suffix}`]: asNumber(value.bill_discount || 0),
    [`qa_hpc_value_bill_discount_percent${suffix}`]: asNumber(
      value.bill_discount_percent || 0,
    ),
    [`qa_hpc_value_point_earn${suffix}`]: asNumber(value.point_earn || 0),
    [`qa_hpc_value_stamp_earn${suffix}`]: asNumber(value.stamp_earn || 0),
    [`qa_hpc_value_fix_product_price${suffix}`]: asNumber(value.fix_product_price || 0),
    [`qa_hpc_label_th${suffix}`]: metadata.promotion_label_th || '',
    [`qa_hpc_condition_th${suffix}`]: metadata.promotion_condition_th || '',
    [`qa_hpc_description_th${suffix}`]: metadata.promotion_description_th || '',
    [`qa_hpc_label_en${suffix}`]: metadata.promotion_label_en || '',
    [`qa_hpc_condition_en${suffix}`]: metadata.promotion_condition_en || '',
    [`qa_hpc_description_en${suffix}`]: metadata.promotion_description_en || '',
  };

  return {
    variables,
    promotion: {
      promotionId,
      promotionName,
      template: promotionTemplate,
      labelTh: metadata.promotion_label_th || '',
      conditionItemIds: conditionItemIds.map(asNumber),
      conditionCategoryIds: conditionCategoryIds.map(asNumber),
      conditionCollectionIds: conditionCollectionIds.map(asNumber),
      conditionQty: asNumber(condition.condition_item_qty || 0),
      conditionPrice: asNumber(condition.condition_item_price || 0),
      conditionTotalBill: asNumber(condition.condition_total_bill_price || 0),
      freeItemQty: asNumber(value.free_item_qty || 0),
      billDiscount: asNumber(value.bill_discount || 0),
      stampEarn: asNumber(value.stamp_earn || 0),
      pointEarn: asNumber(value.point_earn || 0),
      usagePerCart: limitValue(promotion.usage_per_cart),
      usagePerMember: limitValue(promotion.usage_per_member),
      qtyCap: limitValue(promotion.qty),
      coupon: couponFromPostmanVariable(postmanVariables, suffix),
    },
  };
}

function isInsideJsonString(text, position) {
  let insideString = false;
  let escaped = false;

  for (let index = 0; index < position; index += 1) {
    const character = text[index];
    if (escaped) {
      escaped = false;
    } else if (character === '\\') {
      escaped = true;
    } else if (character === '"') {
      insideString = !insideString;
    }
  }
  return insideString;
}

function stripJsonComments(text) {
  let output = '';
  let insideString = false;
  let escaped = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const nextCharacter = text[index + 1];

    if (insideString) {
      output += character;
      if (escaped) {
        escaped = false;
      } else if (character === '\\') {
        escaped = true;
      } else if (character === '"') {
        insideString = false;
      }
      continue;
    }

    if (character === '"') {
      insideString = true;
      output += character;
    } else if (character === '/' && nextCharacter === '/') {
      while (index < text.length && text[index] !== '\n') index += 1;
      if (index < text.length) output += '\n';
    } else if (character === '/' && nextCharacter === '*') {
      index += 2;
      while (index < text.length && !(text[index] === '*' && text[index + 1] === '/')) {
        if (text[index] === '\n') output += '\n';
        index += 1;
      }
      index += 1;
    } else {
      output += character;
    }
  }

  return output;
}

function parsePostmanBody(bodyTemplate, variables, requestName) {
  const expanded = bodyTemplate.replace(/\{\{([^}]+)\}\}/g, (placeholder, key, offset) => {
    if (!Object.prototype.hasOwnProperty.call(variables, key) || variables[key] === undefined) {
      throw new Error(`${requestName}: missing Postman variable "${key}"`);
    }

    const value = variables[key];
    if (isInsideJsonString(bodyTemplate, offset)) {
      return JSON.stringify(String(value)).slice(1, -1);
    }
    if (value === '') return '';
    return JSON.stringify(value);
  });

  try {
    return JSON.parse(stripJsonComments(expanded));
  } catch (error) {
    throw new Error(`${requestName}: could not parse expanded JSON body: ${error.message}`);
  }
}

module.exports = {
  createPostmanATid,
  createPromotionDates,
  createPromotionRequestVariables,
  parsePostmanBody,
  promotionContextFromResponse,
};
