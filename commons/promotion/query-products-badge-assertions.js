const { expect } = require('../../report/expect-report');

const validationMessages = {
  TC01: 'Invalid Request Body',
  TC02: 'Unable to parse request body',
  TC03: 'Invalid Request Body',
  TC04: 'Invalid Request Body',
  TC05: 'Unable to parse request body',
  TC06: 'Invalid Request Body',
  TC07: 'Unable to parse request body',
  TC08: 'Unable to parse request body',
  TC09: 'Unable to parse request body',
  TC10: 'Unable to parse request body',
  TC11: 'Unable to parse request body',
};

function record(failures, assertion) {
  try {
    assertion();
  } catch (error) {
    failures.push(error);
  }
}

function expectEqual(failures, actual, expected, message) {
  record(failures, () => expect(actual, message).toEqual(expected));
}

function expectNotToContain(failures, actual, expected, message) {
  record(failures, () => expect(actual, message).not.toContain(expected));
}

function expectSuccess(result, name, failures) {
  expectEqual(failures, result.response.status(), 200, `${name}: HTTP status`);
  expectEqual(failures, result.body?.code, 'success', `${name}: response code`);
}

function expectTotalPromoDetailResponse(body, suffix, variables, failures) {
  const promotion = body?.data?.promotions?.[0]?.promotion;
  const expected = (name) => variables[`${name}${suffix}`];
  const badgeId = promotion?.badge?.[0]?.badge_id;
  const productIds = suffix === '_1'
    ? promotion?.condition?.[0]?.condition_item_list || []
    : body?.data?.promotions?.[0]?.badge?.product_id || [];
  const condition = promotion?.condition?.[0] || {};
  const value = promotion?.value?.[0] || {};
  const metadata = promotion?.promotion_metadata || {};

  for (const [actual, variable, label] of [
    [String(promotion?.promotion_id), 'qa_hpc_promotion_id', 'Promotion ID'],
    [String(promotion?.seller_id), 'qa_hpc_seller_id', 'Seller ID'],
    [promotion?.promotion_template, 'qa_hpc_promotion_template', 'Promotion template'],
    [promotion?.promotion_name, 'qa_hpc_promotion_name', 'Promotion name'],
    [String(badgeId), 'qa_hpc_badge_id', 'Badge ID'],
    [String(productIds[0] ?? ''), 'qa_hpc_first_product_id', 'First product ID'],
  ]) {
    expectEqual(failures, actual, String(expected(variable)), `[CORE] ${label} matches`);
  }

  if (suffix === '_2') {
    expectEqual(
      failures,
      String(productIds[1] ?? ''),
      String(expected('qa_hpc_second_product_id')),
      '[CORE] Second product ID matches',
    );
  }

  expectEqual(
    failures,
    Number(condition.condition_item_qty).toFixed(0),
    Number(expected('qa_hpc_condition_item_qty')).toFixed(0),
    '[CONDITION] Condition item quantity matches',
  );
  expectEqual(
    failures,
    Number(condition.condition_total_bill_price).toFixed(2),
    Number(expected('qa_hpc_condition_total_bill_price')).toFixed(2),
    '[CONDITION] Total bill price matches',
  );
  expectEqual(
    failures,
    Number(value.bill_discount).toFixed(2),
    Number(expected('qa_hpc_value_bill_discount')).toFixed(2),
    '[VALUE] Bill discount matches',
  );

  if (suffix === '_1') {
    expectEqual(
      failures,
      Number(value.fix_product_price).toFixed(2),
      Number(expected('qa_hpc_value_fix_product_price')).toFixed(2),
      '[VALUE] Fixed product price matches',
    );
    for (const field of [
      'promotion_label_th',
      'promotion_condition_th',
      'promotion_description_th',
    ]) {
      expectEqual(
        failures,
        metadata[field],
        expected(`qa_hpc_${field.replace('promotion_', '')}`),
        `[METADATA] ${field} matches`,
      );
    }
    return;
  }

  expectEqual(
    failures,
    Number(value.stamp_earn).toFixed(0),
    Number(expected('qa_hpc_value_stamp_earn')).toFixed(0),
    '[VALUE] Stamp value matches',
  );
  for (const field of [
    'promotion_label_th',
    'promotion_condition_th',
    'promotion_description_th',
    'promotion_label_en',
    'promotion_condition_en',
    'promotion_description_en',
  ]) {
    expectEqual(
      failures,
      metadata[field],
      expected(`qa_hpc_${field.replace('promotion_', '')}`),
      `[METADATA] ${field} matches`,
    );
  }
}

function expectQueryResponse(result, testCase, variables, failures) {
  if (validationMessages[testCase.id]) {
    expectEqual(failures, result.body?.code, 400, 'Response body: code is 400');
    expectEqual(failures, result.body?.status, 'fail', "Response body: status is 'fail'");
    expectEqual(
      failures,
      result.body?.message,
      validationMessages[testCase.id],
      'Response body: message',
    );
    return;
  }

  expectSuccess(result, testCase.id, failures);
  if (testCase.id === 'TC12') return;

  if (testCase.id === 'TC18') {
    expectEqual(
      failures,
      result.body?.data?.promotion_ids,
      [],
      '[CORE] promotion_ids must be empty when store is excluded',
    );
    return;
  }

  if (testCase.id === 'TC21') {
    expectTotalPromotionResponse(result.body, variables, failures);
    return;
  }

  expectSinglePromotionResponse(result.body, testCase.id, variables, failures);
}

function expectSinglePromotionResponse(body, testCaseId, variables, failures) {
  const productData = body?.data?.products?.[0];
  const promotionId = Number(variables.qa_hpc_promotion_id);
  const badgeId = Number(variables.qa_hpc_badge_id);
  const promotionDetail = productData?.promotion_detail?.find(
    (promotion) => String(promotion.promotion_id) === String(promotionId),
  );

  expectEqual(
    failures,
    String(productData?.product_id),
    String(variables.qa_hpc_first_product_id),
    '[CORE] Product ID matches the expected product',
  );

  if (testCaseId === 'TC16') {
    const promotionIds = productData?.promotion_id;
    const badges = productData?.badge;
    expectNotToContain(
      failures,
      promotionIds,
      promotionId,
      '[CORE] Promotion ID must NOT exist when store is excluded',
    );
    expectEqual(
      failures,
      promotionDetail,
      undefined,
      '[CORE] Promotion detail must NOT exist when store is excluded',
    );
    expectNotToContain(
      failures,
      badges,
      badgeId,
      '[CORE] Badge ID must NOT exist when store is excluded',
    );
    return;
  }

  expectEqual(
    failures,
    Array.isArray(productData?.promotion_id) && productData.promotion_id.includes(promotionId),
    true,
    '[CORE] Promotion ID exists in promotion list',
  );
  expectEqual(
    failures,
    promotionDetail !== undefined,
    true,
    `[CORE] Promotion detail exists for expected promotion ID ${promotionId}`,
  );
  expectEqual(
    failures,
    Array.isArray(productData?.badge) && productData.badge.includes(badgeId),
    true,
    '[CORE] Badge ID is displayed correctly',
  );
  expectEqual(
    failures,
    promotionDetail?.promotion_template,
    variables.qa_hpc_promotion_template,
    '[METADATA] Promotion Template is correct',
  );
  expectEqual(
    failures,
    promotionDetail?.promotion_metadata?.promotion_label_th,
    variables.qa_hpc_label_th,
    '[METADATA] Promotion Label (TH) is correct',
  );

  const sellerId = testCaseId === 'TC13'
    ? variables.qa_hpc_seller_id
    : String(variables.qa_hpc_seller_id);
  const actualSellerId = testCaseId === 'TC13'
    ? promotionDetail?.seller_id
    : String(promotionDetail?.seller_id);
  expectEqual(failures, actualSellerId, sellerId, '[CORE] Seller ID is correct');
}

function expectTotalPromotionResponse(body, variables, failures) {
  const promotionId1 = Number(variables.qa_hpc_promotion_id_1);
  const promotionId2 = Number(variables.qa_hpc_promotion_id_2);
  const promotionIds = body?.data?.promotion_ids;

  expectEqual(
    failures,
    Array.isArray(promotionIds) && promotionIds.includes(promotionId2),
    true,
    '[CORE] Promotion 2 exists',
  );
  expectEqual(
    failures,
    Array.isArray(promotionIds) && promotionIds.includes(promotionId1),
    false,
    '[CORE] Promotion 1 must NOT exist',
  );

  const details = (body?.data?.products || []).flatMap(
    (product) => product.promotion_detail || [],
  );
  const promotionDetail = details.find(
    (promotion) => promotion.promotion_id === promotionId2,
  );
  expectEqual(
    failures,
    promotionDetail !== undefined,
    true,
    '[CORE] Promotion 2 detail exists in products',
  );

  const metadata = promotionDetail?.promotion_metadata || {};
  for (const [field, variable] of [
    ['promotion_label_th', 'qa_hpc_label_th_2'],
    ['promotion_condition_th', 'qa_hpc_condition_th_2'],
    ['promotion_description_th', 'qa_hpc_description_th_2'],
    ['promotion_label_en', 'qa_hpc_label_en_2'],
    ['promotion_condition_en', 'qa_hpc_condition_en_2'],
    ['promotion_description_en', 'qa_hpc_description_en_2'],
  ]) {
    expectEqual(
      failures,
      metadata[field],
      variables[variable],
      `[METADATA] Promotion 2 ${field} matches`,
    );
  }
}

function expectUpdateResponse(result, testCase, variables, suffix, failures) {
  expectSuccess(result, testCase.id, failures);
  const promotion = result.body?.data?.promotion;
  const promotionId = Number(variables[`qa_hpc_promotion_id${suffix}`]);
  const badgeId = Number(variables[`qa_hpc_badge_id${suffix}`]);

  if (testCase.id !== 'TC21') {
    expectEqual(
      failures,
      promotion?.promotion_id,
      promotionId,
      '[CORE] Promotion ID matches the created ID',
    );
    expectEqual(
      failures,
      promotion?.seller_id,
      Number(variables[`qa_hpc_seller_id${suffix}`]),
      '[CORE] Seller ID matches the expected seller',
    );
    expectEqual(
      failures,
      promotion?.promotion_template,
      variables[`qa_hpc_promotion_template${suffix}`],
      '[CORE] Promotion Template is correct',
    );
    expectEqual(
      failures,
      promotion?.badge?.[0]?.badge_id,
      badgeId,
      '[FEATURE] Badge ID matches the created badge',
    );
    return;
  }

  expectEqual(
    failures,
    String(promotion?.promotion_id),
    String(promotionId),
    `[CORE] Promotion ID matches Promotion ${suffix.slice(1)}`,
  );
  expectEqual(
    failures,
    String(promotion?.badge?.[0]?.badge_id),
    String(badgeId),
    `[CORE] Badge ID matches Promotion ${suffix.slice(1)}`,
  );
  expectEqual(failures, promotion?.is_active, 0, '[CORE] is_active must be false (0)');

  const condition = promotion?.condition?.[0] || {};
  expectEqual(
    failures,
    Number(condition.condition_item_qty).toFixed(0),
    Number(variables[`qa_hpc_condition_item_qty${suffix}`]).toFixed(0),
    '[CONDITION] Condition item quantity matches',
  );
  expectEqual(
    failures,
    Number(condition.condition_total_bill_price).toFixed(2),
    Number(variables[`qa_hpc_condition_total_bill_price${suffix}`]).toFixed(2),
    '[CONDITION] Total bill price matches',
  );

  const value = promotion?.value?.[0] || {};
  expectEqual(
    failures,
    Number(value.bill_discount).toFixed(2),
    Number(variables[`qa_hpc_value_bill_discount${suffix}`]).toFixed(2),
    '[VALUE] Bill discount matches',
  );
  if (suffix === '_2') {
    expectEqual(
      failures,
      Number(value.stamp_earn).toFixed(0),
      Number(variables.qa_hpc_value_stamp_earn_2).toFixed(0),
      '[VALUE] Stamp value matches Promotion 2',
    );
  }
}

module.exports = {
  expectQueryResponse,
  expectSuccess,
  expectTotalPromoDetailResponse,
  expectUpdateResponse,
};
