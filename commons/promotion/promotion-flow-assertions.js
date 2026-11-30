const { expect, setAssertionEndpoint } = require('../../report/expect-report');

const SENTINEL = 4294967295;

function createSoftExpect(failures) {
  return (actual, message) => new Proxy(expect(actual, message, 1), {
    get(target, property, receiver) {
      const matcher = Reflect.get(target, property, receiver);
      if (typeof matcher !== 'function') return matcher;

      return (...args) => {
        try {
          const result = matcher(...args);
          if (result && typeof result.then === 'function') {
            return result.catch((error) => failures.push(error));
          }
          return result;
        } catch (error) {
          failures.push(error);
          return undefined;
        }
      };
    },
  });
}

function expectReserveResponse(
  result,
  definition,
  promotions,
  failures = [],
  scenario,
) {
  const softExpect = createSoftExpect(failures);
  setAssertionEndpoint(result.response, definition.method, {
    requestBody: result.requestBody,
    responseBody: result.body,
  });

  const data = result.body?.data;
  const cart = data?.carts?.[0];
  if (definition.name === 'reserve_promo - not exist') {
    const globalPromotions = data?.cart_promotion_items;
    softExpect(Array.isArray(globalPromotions), `${definition.name}: global promotions`)
      .toBe(true);
    if (Array.isArray(globalPromotions)) {
      softExpect(globalPromotions, `${definition.name}: no global promotions`).toEqual([]);
    }
    softExpect(Boolean(cart), `${definition.name}: reserve response contains a cart`).toBe(true);
    if (!cart) return failures;

    const cartPromotions = cart.cart_promotion_items;
    softExpect(Array.isArray(cartPromotions), `${definition.name}: cart promotions`)
      .toBe(true);
    if (Array.isArray(cartPromotions)) {
      softExpect(cartPromotions, `${definition.name}: no cart promotions`).toEqual([]);
    }
    const pricing = cart.pricing_summary || {};
    softExpect(Number(pricing.total_price), `${definition.name}: total price`)
      .toBe(Number(pricing.subtotal_price));
    softExpect(Number(pricing.price_discount), `${definition.name}: price discount`).toBe(0);
    return failures;
  }

  const cartPromotionItems = cart?.cart_promotion_items || [];
  const subcartItems = cart?.subcart_items || [];
  const couponResults = cart?.coupon_results || [];
  softExpect(result.body?.code, `${definition.name}: response code`).toBe('success');
  softExpect(Boolean(cart), `${definition.name}: reserve response contains a cart`).toBe(true);
  if (!cart) return failures;

  validatePromotion(softExpect, promotions.get('_1'), cartPromotionItems, subcartItems);

  if (scenario === 'with_coupon') {
    softExpect(
      Boolean(couponResults.find((coupon) => coupon.code === 'success')),
      `${definition.name}: response contains a successful coupon result`,
    ).toBe(true);
    validatePromotion(softExpect, promotions.get('_3'), cartPromotionItems, subcartItems);
  }

  const pricing = cart.pricing_summary || {};
  softExpect(Number(pricing.total_price), `${definition.name}: total price`)
    .toBeGreaterThanOrEqual(0);
  return failures;
}

function validatePromotion(softExpect, promo, cartPromotionItems, subcartItems) {
  if (!promo) {
    softExpect(Boolean(promo), 'Created promotion context is available').toBe(true);
    return;
  }

  const promoItem = promo.coupon
    ? cartPromotionItems.find((item) => item.related_coupon === promo.coupon)
    : cartPromotionItems.find((item) => (
      item.related_coupon === ''
      && item.promotion_type === promo.template
      && item.promotion_name === promo.promotionName
    ));

  softExpect(
    Boolean(promoItem),
    `Cart contains promotion "${promo.promotionName}" (ID ${promo.promotionId}, template ${promo.template})`,
  ).toBe(true);
  if (!promoItem) return;

  const usageCalculation = calculateUsageDetails(promo, promoItem, subcartItems);
  const expectedUsage = usageCalculation.usage;
  softExpect(
    Number(promoItem.cart_usage_count),
    `${promo.promotionName}: cart usage count; ${usageCalculation.explanation}`,
  ).toBe(expectedUsage);
  softExpect(
    promoItem.promotion_metadata?.promotion_label_th,
    `${promo.promotionName}: returned Thai label matches the created promotion`,
  ).toBe(promo.labelTh);

  if (promo.template.includes('GET_STAMP')) {
    const expectedStampReward = promo.stampEarn * expectedUsage;
    softExpect(
      Number(promoItem.stamp_earn),
      `${promo.promotionName}: รางวัลแสตมป์\n`
        + `${promo.stampEarn} ดวงต่อรอบ × ${expectedUsage} รอบ = ${expectedStampReward} ดวง\n`
        + usageCalculation.explanation,
    ).toBe(expectedStampReward);
  } else if (promo.template.includes('GET_POINT')) {
    const expectedPointReward = promo.pointEarn * expectedUsage;
    softExpect(
      Number(promoItem.point_earn),
      `${promo.promotionName}: รางวัลแต้ม\n`
        + `${promo.pointEarn} แต้มต่อรอบ × ${expectedUsage} รอบ = ${expectedPointReward} แต้ม\n`
        + usageCalculation.explanation,
    ).toBe(expectedPointReward);
  } else if (promo.template.includes('GET_DISCOUNT')) {
    const expectedDiscount = promo.billDiscount * expectedUsage;
    softExpect(
      Number(promoItem.discount_amount),
      `${promo.promotionName}: คำนวณส่วนลด\n`
        + `${promo.billDiscount} บาทต่อรอบ × ${expectedUsage} รอบ = ${expectedDiscount} บาท\n`
        + usageCalculation.explanation,
    ).toBe(expectedDiscount);
  } else {
    softExpect(Number(promoItem.qty), `${promo.promotionName}: free item quantity`)
      .toBe(expectedUsage * promo.freeItemQty);
  }
}

function getConditionSubcartItems(promo, promoItem, subcartItems) {
  if (promo.template.startsWith('TOTAL_BILL')) return subcartItems;

  const relatedProducts = promoItem.related_products || [];
  if (relatedProducts.length > 0) {
    const relatedIds = relatedProducts.map((item) => Number(item.product_id));
    const relatedItems = subcartItems.filter((item) => (
      relatedIds.includes(Number(item.product_id))
    ));
    if (relatedItems.length > 0) return relatedItems;
  }

  return subcartItems.filter((item) => {
    const itemId = Number(item.product_id);
    const matchesId = itemId !== SENTINEL && promo.conditionItemIds.includes(itemId);
    const matchesCategory = (item.category_ids || [])
      .some((id) => promo.conditionCategoryIds.includes(Number(id)));
    const matchesCollection = (item.collection_ids || [])
      .some((id) => promo.conditionCollectionIds.includes(Number(id)));
    return matchesId || matchesCategory || matchesCollection;
  });
}

function calculateUsageDetails(promo, promoItem, subcartItems) {
  if (promo.template.endsWith('_N_STEP')) {
    const tier = promoItem ? Number(promoItem.tier) : 0;
    return {
      usage: tier,
      explanation: `ใช้จำนวนรอบตามระดับขั้นที่ API ตอบกลับ (${tier} รอบ)`,
    };
  }

  const matchedItems = getConditionSubcartItems(promo, promoItem, subcartItems);
  const totalQty = matchedItems.reduce((sum, item) => sum + Number(item.qty), 0);
  const totalSubtotal = matchedItems.reduce(
    (sum, item) => sum + Number(item.qty) * Number(item.price_sale),
    0,
  );

  let rawUsage = 0;
  let rule;
  if (promo.template.includes('_TO_PRICE_')) {
    rawUsage = promo.conditionPrice > 0
      ? Math.floor(totalSubtotal / promo.conditionPrice)
      : 0;
    rule = `ยอดสินค้าที่เข้าเงื่อนไข ${totalSubtotal} บาท ÷ ราคาขั้นต่ำ `
      + `${promo.conditionPrice} บาท = ${rawUsage} รอบ (ปัดเศษลง)`;
  } else if (promo.template.startsWith('TOTAL_BILL')) {
    if (promo.template === 'TOTAL_BILL_GET_DISCOUNT') {
      rawUsage = promo.conditionTotalBill > 0 && totalSubtotal >= promo.conditionTotalBill ? 1 : 0;
      rule = `ยอดตะกร้า ${totalSubtotal} บาท ${rawUsage ? 'ถึง' : 'ไม่ถึง'} `
        + `ยอดขั้นต่ำ ${promo.conditionTotalBill} บาท = ${rawUsage} รอบ`;
    } else {
      rawUsage = promo.conditionTotalBill > 0
        ? Math.floor(totalSubtotal / promo.conditionTotalBill)
        : 0;
      rule = `ยอดตะกร้า ${totalSubtotal} บาท ÷ ยอดขั้นต่ำ `
        + `${promo.conditionTotalBill} บาท = ${rawUsage} รอบ (ปัดเศษลง)`;
    }
  } else {
    rawUsage = promo.conditionQty > 0 ? Math.floor(totalQty / promo.conditionQty) : 0;
    rule = `จำนวนสินค้าที่เข้าเงื่อนไข ${totalQty} ชิ้น ÷ จำนวนขั้นต่ำ `
      + `${promo.conditionQty} ชิ้น = ${rawUsage} รอบ (ปัดเศษลง)`;
  }

  const limits = [
    { label: 'ต่อรถเข็น', value: promo.usagePerCart },
    { label: 'ต่อสมาชิก', value: promo.usagePerMember },
    { label: 'จำนวนสิทธิ์โปรโมชัน', value: promo.qtyCap },
  ].filter(({ value }) => value !== SENTINEL && value > 0);
  const usage = limits.length > 0
    ? Math.min(rawUsage, ...limits.map(({ value }) => value))
    : rawUsage;
  const itemBreakdown = matchedItems.map((item, index) => {
    const quantity = Number(item.qty);
    const price = Number(item.price_sale);
    const itemId = Number(item.product_id);
    const itemName = itemId && itemId !== SENTINEL
      ? `สินค้า ${itemId}`
      : `รายการสินค้า ${index + 1} (ไม่ได้ระบุรหัสสินค้า)`;
    const categories = (item.category_ids || []).filter((id) => Number(id) !== SENTINEL);
    const collections = (item.collection_ids || []).filter((id) => Number(id) !== SENTINEL);
    const filters = [
      categories.length ? `หมวดหมู่ ${categories.join(', ')}` : null,
      collections.length ? `คอลเลกชัน ${collections.join(', ')}` : null,
    ].filter(Boolean);
    return `${itemName}${filters.length ? ` [${filters.join('; ')}]` : ''}: `
      + `${quantity} ชิ้น × ${price} บาท = ${quantity * price} บาท`;
  });
  const appliedLimits = limits.length > 0
    ? `สิทธิ์สูงสุด: ${limits.map(({ label, value }) => `${label} ${value} ครั้ง`).join(', ')}; `
      + `ใช้จริง ${usage} รอบ`
    : `ไม่มีการจำกัดจำนวนรอบ; ใช้ ${usage} รอบ`;

  return {
    usage,
    explanation: `คำนวณจำนวนรอบ: ${rule}\nรายการที่นำมาคิด:\n`
      + `${itemBreakdown.map((item) => `- ${item}`).join('\n') || '- ไม่มีรายการ'}\n`
      + `ข้อจำกัด: ${appliedLimits}`,
  };
}

function expectUpdateSuccess(result, definition) {
  setAssertionEndpoint(result.response, definition.method, {
    requestBody: result.requestBody,
    responseBody: result.body,
  });
  expect(result.body.data?.promotion, `${definition.name}: promotion data`).toBeTruthy();
  const promotionId = result.body.data.promotion.promotion_id;
  expect(
    promotionId,
    `${definition.name}: promotion ID`,
  ).toBe(Number(promotionId));
  expect(
    result.body.data.promotion.is_active,
    `${definition.name}: promotion inactive`,
  ).toBe(0);
}

module.exports = {
  expectReserveResponse,
  expectUpdateSuccess,
};
