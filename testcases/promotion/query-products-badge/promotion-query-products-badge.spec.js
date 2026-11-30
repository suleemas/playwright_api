const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const apiClient = require('../../../commons/promotion/query-products-badge/api-client');
const { attachReportRow } = require('../../../commons/promotion/result-logger');
const {
  SELLER_ID,
  product_id_1,
  TC19_UNRELATED_PRODUCT_ID,
  TC21_TOTAL_PRODUCT_ID,
  TC21_BUY_X_PRODUCT_ID,
  EXCLUDE_STORE_ID,
  EXPECTED_START_DATE,
  EXPECTED_END_DATE,
  buildPromotionBody,
  buildMultiProductPromotionBody,
  buildExcludedStorePromotionBody,
  buildEligibilityPromotionBody,
  buildUnmatchedProductPromotionBody,
  buildSomeProductPromotionBody,
  buildDuplicateProductPromotionBody,
  buildTotalBillPromotionBody,
  buildBuyXStampPromotionBody,
  buildUpdateBody,
} = require('../../../dataset/promotion/query-products-badge/data');

function expectSuccess({ response, responseBody }, step) {
  expect(response.status(), `${step}: HTTP status; response=${JSON.stringify(responseBody)}`).toBe(200);
  expect(responseBody && responseBody.code, `${step}: API code`).toBe('success');
}

function findValue(value, key) {
  if (!value || typeof value !== 'object') return undefined;
  if (Object.prototype.hasOwnProperty.call(value, key) && value[key] !== null) return value[key];
  for (const child of Object.values(value)) {
    const found = findValue(child, key);
    if (found !== undefined) return found;
  }
  return undefined;
}

function teardownStatePath(outputDir, caseId) {
  const resolvedOutputDir = outputDir || path.resolve(process.cwd(), 'test-results');
  return path.join(resolvedOutputDir, `promotion-query-products-badge-${caseId}-teardown.json`);
}

function attachEndpointReport(steps) {
  attachReportRow({
    expectedText: steps.map((step) => `${step.name}: ${step.expected}`).join('\n'),
    actualText: steps.map((step) => `${step.name}: ${step.actual}`).join('\n') || 'ยังไม่มี API response ในรอบนี้',
    requestBody: steps.map(({ name, requestBody }) => ({ name, body: requestBody })),
    responseBody: steps.map(({ name, status, responseBody }) => ({ name, httpStatus: status, body: responseBody })),
    httpStatus: steps.map((step) => step.status).join(', '),
  });
}

async function getPromoDetailWhenAvailable(request, promotionId) {
  const maxAttempts = 10;
  const delayMs = 1000;
  let result;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    result = await apiClient.getPromoDetail(request, SELLER_ID, { promotion_ids: [promotionId] });
    const invalidBodyResponse = result.response.status() === 400
      && result.responseBody?.message === 'Invalid Request Body';
    if (invalidBodyResponse && attempt < maxAttempts) {
      // This v2 route has intermittently returned a transient 400 for the
      // same valid promotion_ids request; retry the unchanged request.
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      continue;
    }
    expectSuccess(result, 'get_promo_detail');
    const matchingPromotion = result.responseBody?.data?.promotions?.find(
      (entry) => entry.promotion?.promotion_id === promotionId,
    );
    if (matchingPromotion) {
      return result;
    }
    if (attempt < maxAttempts) {
      // Allow the detail service to observe the just-created/updated record.
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw new Error(
    `get_promo_detail returned no promotion after ${maxAttempts} attempts for promotion_id=${promotionId}; ` +
    `last response=${JSON.stringify(result.responseBody)}`,
  );
}

async function queryProductsBadgeWhenAvailable(request, sellerId, queryBody, promotionId, badgeId, productIds, { expectNoPromotion = false, productExpectations, maxAttempts = 10 } = {}) {
  const delayMs = 1000;
  let result;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    result = await apiClient.queryProductsBadge(request, sellerId, queryBody);
    expectSuccess(result, 'query_products_badge');
    const products = result.responseBody?.data?.products || [];
    const allProductsReturned = productIds.every((id) => products.some((item) => item.product_id === id));
    const responsePromotionIds = result.responseBody?.data?.promotion_ids;
    if (productExpectations) {
      const productExpectationsMatch = productExpectations.every(({ productId, expectPromotion }) => {
        const product = products.find((item) => item.product_id === productId);
        const hasPromotion = product?.promotion_detail?.some((item) => item.promotion_id === promotionId) || false;
        const hasPromotionId = product?.promotion_id?.includes(promotionId) || false;
        const hasBadgeId = product?.badge?.includes(badgeId) || false;
        return Boolean(product)
          && hasPromotion === expectPromotion
          && (!expectPromotion || (hasPromotionId && hasBadgeId));
      });
      if (allProductsReturned && productExpectationsMatch) return result;
    }
    if (expectNoPromotion && allProductsReturned && Array.isArray(responsePromotionIds) && responsePromotionIds.length === 0) {
      return result;
    }
    const allProductsHavePromotionDetail = productIds.every((id) => {
      const product = products.find((item) => item.product_id === id);
      return product?.promotion_id?.includes(promotionId)
        && product?.badge?.includes(badgeId)
        && product?.promotion_detail?.some((item) => item.promotion_id === promotionId);
    });
    if (allProductsReturned && allProductsHavePromotionDetail) return result;
    if (attempt < maxAttempts) {
      // query_products_badge can lag behind the promotion mutation/detail API.
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  return result;
}

async function runPromotionWorkflow(request, testInfo, { caseId, createBody, updateBodyFactory, queryOptions = {} }) {
    const reportSteps = [];
    const teardownFile = teardownStatePath(testInfo.config.outputDir, caseId);
    if (fs.existsSync(teardownFile)) fs.unlinkSync(teardownFile);
    try {
    const created = await apiClient.createPromo(request, SELLER_ID, createBody);
    const createdProductIds = created.responseBody?.data?.badge?.product_id;
    reportSteps.push({
      name: 'create_promo', expected: `HTTP 200, code success, promotion_id/badge_id มีค่า, product_ids=${JSON.stringify(createBody.condition[0].condition_item_list)}, วันที่ตรงตามกำหนด`,
      actual: `HTTP ${created.response.status()}, code=${created.responseBody?.code}, promotion_id=${created.responseBody?.data?.promotion?.promotion_id}, badge_id=${findValue(created.responseBody?.data?.promotion?.badge, 'badge_id')}, product_ids=${JSON.stringify(createdProductIds)}, start_date=${created.responseBody?.data?.promotion?.start_date}, end_date=${created.responseBody?.data?.promotion?.end_date}`,
      requestBody: createBody, status: created.response.status(), responseBody: created.responseBody,
    });
    expectSuccess(created, 'create_promo');
    expect(created.responseBody?.data?.promotion?.start_date, 'create_promo start_date').toBe(EXPECTED_START_DATE);
    expect(created.responseBody?.data?.promotion?.end_date, 'create_promo end_date').toBe(EXPECTED_END_DATE);
    // create_promo returns the ID at data.promotion.promotion_id. Keep this
    // exact source so the ID sent to update_promo cannot accidentally come
    // from a product/badge field with a similar name.
    const promotionId = created.responseBody?.data?.promotion?.promotion_id;
    expect(promotionId, 'create_promo should return promotion_id').not.toBeNull();
    expect(promotionId, 'create_promo should return promotion_id').not.toBeUndefined();
    const badgeId = findValue(created.responseBody?.data?.promotion?.badge, 'badge_id');
    expect(badgeId, 'create_promo should return badge_id').not.toBeNull();
    expect(badgeId, 'create_promo should return badge_id').not.toBeUndefined();
    expect(badgeId, 'create_promo badge_id should match the create request').toBe(createBody.badge[0].badge_id);
    expect(Array.isArray(createdProductIds), 'create_promo should return product_id list').toBe(true);
    expect(createdProductIds, 'create_promo product IDs should match the create request').toEqual(createBody.condition[0].condition_item_list);

    const updateBody = updateBodyFactory
      ? updateBodyFactory(promotionId, createBody)
      : buildUpdateBody(promotionId);
    const updated = await apiClient.updatePromo(request, SELLER_ID, updateBody);
    reportSteps.push({
      name: 'update_promo', expected: `HTTP 200, code success, promotion_id=${promotionId}, badge_id=${badgeId}, วันที่ตรงตามกำหนด`,
      actual: `HTTP ${updated.response.status()}, code=${updated.responseBody?.code}, promotion_id=${updated.responseBody?.data?.promotion?.promotion_id}, badge_id=${findValue(updated.responseBody?.data?.promotion?.badge, 'badge_id')}, start_date=${updated.responseBody?.data?.promotion?.start_date}, end_date=${updated.responseBody?.data?.promotion?.end_date}`,
      requestBody: updateBody, status: updated.response.status(), responseBody: updated.responseBody,
    });
    expectSuccess(updated, 'update_promo');
    expect(updated.responseBody?.data?.promotion?.promotion_id, 'update response should return the same promotion_id').toBe(promotionId);
    expect(updated.responseBody?.data?.promotion?.start_date, 'update_promo start_date').toBe(EXPECTED_START_DATE);
    expect(updated.responseBody?.data?.promotion?.end_date, 'update_promo end_date').toBe(EXPECTED_END_DATE);
    expect(findValue(updated.responseBody?.data?.promotion?.badge, 'badge_id'), 'update response badge_id should match create_promo').toBe(badgeId);

    const detail = await getPromoDetailWhenAvailable(request, promotionId);
    expect(
      detail.responseBody?.data?.promotions?.some((entry) => entry.promotion?.promotion_id === promotionId),
      `get_promo_detail should return promotion_id=${promotionId}`,
    ).toBe(true);
    const detailEntry = detail.responseBody.data.promotions.find(
      (entry) => entry.promotion?.promotion_id === promotionId,
    );
    const detailBody = { promotion_ids: [promotionId] };
    reportSteps.push({
      name: 'get_promo_detail', expected: `HTTP 200, code success, promotion_id=${promotionId}, badge_id=${badgeId}, active, วันที่/template ตรง`,
      actual: `HTTP ${detail.response.status()}, code=${detail.responseBody?.code}, promotion_id=${detailEntry.promotion.promotion_id}, product_ids=${JSON.stringify(detailEntry.badge?.product_id)}, is_active=${detailEntry.promotion.is_active}, start_date=${detailEntry.promotion.start_date}, end_date=${detailEntry.promotion.end_date}, promotion_template=${detailEntry.promotion.promotion_template}, badge_id=${findValue(detailEntry.promotion.badge, 'badge_id')}`,
      requestBody: detailBody, status: detail.response.status(), responseBody: detail.responseBody,
    });
    // Preserve the promotion object returned by get_promo_detail. The teardown
    // case reuses this complete payload and changes only is_active to 0.
    fs.mkdirSync(path.dirname(teardownFile), { recursive: true });
    fs.writeFileSync(teardownFile, JSON.stringify({
      promotionId,
      badgeId,
      promotion: JSON.parse(JSON.stringify(detailEntry.promotion)),
    }));
    expect(findValue(detail.responseBody, 'product_id'), `detail should contain product_id; response=${JSON.stringify(detail.responseBody)}`).not.toBeUndefined();
    expect(detailEntry.badge?.product_id, 'get_promo_detail product IDs should match create_promo').toEqual(createdProductIds);
    expect(detailEntry.promotion.condition?.[0]?.condition_item_list, 'get_promo_detail condition product IDs should match create_promo').toEqual(createdProductIds);
    if (queryOptions.absentProductId !== undefined) {
      expect(detailEntry.badge?.product_id, 'get_promo_detail should not include the unrelated query product').not.toContain(queryOptions.absentProductId);
    }
    expect(findValue(detailEntry.promotion.badge, 'badge_id'), 'get_promo_detail badge_id should match create_promo').toBe(badgeId);
    expect(findValue(detail.responseBody, 'is_active'), 'detail should be active').toBeTruthy();
    expect(findValue(detail.responseBody, 'start_date')).toBe(EXPECTED_START_DATE);
    expect(findValue(detail.responseBody, 'end_date')).toBe(EXPECTED_END_DATE);
    expect(findValue(detail.responseBody, 'promotion_template')).toBe('SAME_PRODUCT_GET_DISCOUNT');

    const eligibilityValues = queryOptions.eligibilityValues || [1];
    const productExpectations = typeof queryOptions.productExpectations === 'function'
      ? queryOptions.productExpectations(createdProductIds)
      : queryOptions.productExpectations;
    const queryProductIds = queryOptions.queryProductIds
      || productExpectations?.map((item) => item.productId)
      || createdProductIds;
    for (const eligibilityValue of eligibilityValues) {
      const expectNoPromotion = queryOptions.expectNoPromotion
        || (queryOptions.noPromotionForEligibilityValues || []).includes(eligibilityValue);
      const queryBody = {
        products: queryProductIds.map((productId) => {
          const product = { product_id: productId, seller_id: SELLER_ID };
          if (!queryOptions.minimalQueryProducts) {
            Object.assign(product, {
              collection_ids: [],
              category_ids: [],
              shipping_method_id: 1,
              is_eligible_for_promotion: eligibilityValue,
            });
          }
          if (queryOptions.storeId !== undefined) product.store_id = queryOptions.storeId;
          return product;
        }),
      };
      const badge = await queryProductsBadgeWhenAvailable(
        request,
        SELLER_ID,
        queryBody,
        promotionId,
        badgeId,
        queryProductIds,
        {
          expectNoPromotion,
          productExpectations,
          maxAttempts: queryOptions.queryMaxAttempts || 10,
        },
      );
      const queryProductResults = badge.responseBody?.data?.products || [];
      const returnedProductIds = queryProductResults.map((item) => item.product_id);
      const productActuals = productExpectations
        ? productExpectations.map(({ productId }, index) => {
          const product = queryOptions.expectDuplicateResults
            ? queryProductResults[index]
            : queryProductResults.find((item) => item.product_id === productId);
          const promotion = product?.promotion_detail?.find((item) => item.promotion_id === promotionId);
          const template = promotion?.promotion_template || 'ไม่มี (ไม่มี promotion)';
          const occurrence = queryOptions.expectDuplicateResults ? ` ตัวที่ ${index + 1}` : '';
          return `product_id${occurrence}=${productId}, badges=${JSON.stringify(product?.badge || [])}, promotion_ids=${JSON.stringify(product?.promotion_id || [])}, promotion_template=${template}`;
        })
        : queryProductResults.map((product) => {
          const matchingPromotion = product.promotion_detail?.find((item) => item.promotion_id === promotionId);
          const template = matchingPromotion?.promotion_template || 'ไม่มี (ไม่มี promotion)';
          return `product_id=${product.product_id}, badges=${JSON.stringify(product.badge || [])}, promotion_ids=${JSON.stringify(product.promotion_id || [])}, promotion_template=${template}`;
        });
      reportSteps.push({
        name: `query_products_badge eligible=${eligibilityValue}`,
        expected: productExpectations
          ? queryOptions.expectDuplicateResults
            ? `HTTP 200, code success; product_id=${queryProductIds[0]} ตัวที่ 1, 2 ต้องมี promotion_id=${promotionId}, badge_id=${badgeId}, promotion_template=SAME_PRODUCT_GET_DISCOUNT`
            : `HTTP 200, code success; product_id ตัวที่ 1, 2 ต้องมี promotion_id, badge_id=${badgeId}, promotion_template=SAME_PRODUCT_GET_DISCOUNT; product_id=${TC19_UNRELATED_PRODUCT_ID} ต้องมี badges=[] และ promotion_ids=[]`
          : expectNoPromotion
            ? `HTTP 200, code success, query_product_ids=${JSON.stringify(queryProductIds)}, promotion_ids=[]`
            : `HTTP 200, code success, product_ids=${JSON.stringify(queryProductIds)}, badge_id=${badgeId}, promotion_id=${promotionId}, template=SAME_PRODUCT_GET_DISCOUNT`,
        actual: `HTTP ${badge.response.status()}, code=${badge.responseBody?.code}, ${productActuals.join('; ')}`,
        requestBody: queryBody, status: badge.response.status(), responseBody: badge.responseBody,
      });
      expectSuccess(badge, 'query_products_badge');
      if (queryOptions.expectDuplicateResults) {
        expect(returnedProductIds, 'query_products_badge should preserve both duplicate product_id entries').toEqual(queryProductIds);
      } else {
        expect(returnedProductIds, 'query_products_badge should return every requested product ID').toEqual(expect.arrayContaining(queryProductIds));
      }
      if (productExpectations) {
        const expectsAnyPromotion = productExpectations.some((item) => item.expectPromotion);
        if (!expectsAnyPromotion) {
          expect(badge.responseBody?.data?.promotion_ids).toEqual([]);
        }
        for (const [index, { productId, expectPromotion }] of productExpectations.entries()) {
          const productResult = queryOptions.expectDuplicateResults
            ? queryProductResults[index]
            : queryProductResults.find((item) => item.product_id === productId);
          const occurrence = queryOptions.expectDuplicateResults ? ` at position ${index + 1}` : '';
          expect(productResult, `query result should include product_id=${productId}${occurrence}`).toBeTruthy();
          if (expectPromotion) {
            expect(productResult.promotion_id, `product_id=${productId}${occurrence} should return created promotion_id`).toContain(promotionId);
            expect(productResult.badge, `product_id=${productId}${occurrence} should return created badge_id`).toContain(badgeId);
            const matchingPromotion = productResult.promotion_detail?.find((item) => item.promotion_id === promotionId);
            expect(matchingPromotion, `product_id=${productId}${occurrence} should return created promotion detail`).toBeTruthy();
            expect(matchingPromotion.promotion_template, `product_id=${productId}${occurrence} promotion_template`).toBe('SAME_PRODUCT_GET_DISCOUNT');
          } else {
            expect(productResult.promotion_id, `product_id=${productId} should have no promotions`).toEqual([]);
            expect(productResult.promotion_detail?.some((item) => item.promotion_id === promotionId)).toBe(false);
          }
        }
      } else if (expectNoPromotion) {
        expect(badge.responseBody?.data?.promotion_ids, `promotion_ids should be empty for query_product_ids=${JSON.stringify(queryProductIds)}`).toEqual([]);
        for (const productId of queryProductIds) {
          const productResult = queryProductResults.find((item) => item.product_id === productId);
          expect(productResult, `query result should include product_id=${productId}`).toBeTruthy();
          expect(productResult.promotion_detail?.some((item) => item.promotion_id === promotionId),
            `promotion_id=${promotionId} should not appear for is_eligible_for_promotion=${eligibilityValue}`).toBe(false);
        }
      } else {
        for (const productId of createdProductIds) {
          const productResult = queryProductResults.find((item) => item.product_id === productId);
          expect(productResult, `query result should include product_id=${productId}`).toBeTruthy();
          expect(productResult.promotion_id, `product_id=${productId} should include the created promotion_id`).toContain(promotionId);
          expect(productResult.badge, `product_id=${productId} should include the created badge_id`).toContain(badgeId);
          const matchingPromotion = productResult.promotion_detail?.find((item) => item.promotion_id === promotionId);
          expect(matchingPromotion, `query result should include promotion_id=${promotionId} for product_id=${productId}`).toBeTruthy();
          expect(matchingPromotion.promotion_template).toBe('SAME_PRODUCT_GET_DISCOUNT');
        }
      }
    }
    } finally {
      attachEndpointReport(reportSteps);
    }
}

async function deactivatePromotion(request, testInfo, caseId) {
    const teardownFile = teardownStatePath(testInfo.config.outputDir, caseId);
    const captured = fs.existsSync(teardownFile) ? JSON.parse(fs.readFileSync(teardownFile, 'utf8')) : null;
    test.skip(!captured, `No promotion detail was captured for ${caseId}`);

    const teardownBody = {
      ...captured.promotion,
      // get_promo_detail returns formatted timestamps, but mutation requests
      // require compact YYYYMMDDHHmmss values (same format as create/update).
      start_date: captured.promotion.start_date.replace(/\D/g, ''),
      end_date: captured.promotion.end_date.replace(/\D/g, ''),
      is_active: 0,
    };
    // These IDs are server-owned. Echoing their sentinel values from the
    // detail response can collide with unique indexes on update.
    delete teardownBody.reference_id;
    delete teardownBody.group_id;
    teardownBody.condition = (teardownBody.condition || []).map((condition) => {
      const { reference_tier_id, ...requestCondition } = condition;
      return requestCondition;
    });
    const result = await apiClient.updatePromo(request, SELLER_ID, teardownBody);
    attachEndpointReport([{
      name: 'teardown update_promo',
      expected: `HTTP 200, code success, promotion_id=${captured.promotionId}, badge_id=${captured.badgeId}, วันที่ตรง, is_active=0`,
      actual: `HTTP ${result.response.status()}, code=${result.responseBody?.code}, promotion_id=${result.responseBody?.data?.promotion?.promotion_id}, badge_id=${findValue(result.responseBody?.data?.promotion?.badge, 'badge_id')}, start_date=${result.responseBody?.data?.promotion?.start_date}, end_date=${result.responseBody?.data?.promotion?.end_date}, is_active=${result.responseBody?.data?.promotion?.is_active}`,
      requestBody: teardownBody,
      status: result.response.status(),
      responseBody: result.responseBody,
    }]);
    expectSuccess(result, 'teardown update_promo');
    expect(result.responseBody?.data?.promotion?.promotion_id, 'teardown should update the created promotion').toBe(captured.promotionId);
    expect(result.responseBody?.data?.promotion?.is_active, 'teardown should set is_active to 0').toBe(0);
    expect(result.responseBody?.data?.promotion?.start_date, 'teardown start_date should be preserved').toBe(EXPECTED_START_DATE);
    expect(result.responseBody?.data?.promotion?.end_date, 'teardown end_date should be preserved').toBe(EXPECTED_END_DATE);
    expect(findValue(result.responseBody?.data?.promotion?.badge, 'badge_id'), 'teardown badge_id should match create_promo').toBe(captured.badgeId);
    if (fs.existsSync(teardownFile)) fs.unlinkSync(teardownFile);
}

async function runTotalTemplateWorkflow(request, testInfo) {
  const caseId = 'TC21';
  const stateFile = teardownStatePath(testInfo.config.outputDir, caseId);
  if (fs.existsSync(stateFile)) fs.unlinkSync(stateFile);
  const reportSteps = [];
  const definitions = [
    { name: 'TOTAL_BILL', body: buildTotalBillPromotionBody(), productId: TC21_TOTAL_PRODUCT_ID, template: 'TOTAL_BILL_GET_DISCOUNT', hasBadge: false },
    { name: 'BUY_X', body: buildBuyXStampPromotionBody(), productId: TC21_BUY_X_PRODUCT_ID, template: 'BUY_X_GET_STAMP', hasBadge: true },
  ];
  const promotions = [];
  const saveState = () => {
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    fs.writeFileSync(stateFile, JSON.stringify({ promotions }));
  };

  try {
    for (const definition of definitions) {
      // eslint-disable-next-line no-await-in-loop
      const created = await apiClient.createPromo(request, SELLER_ID, definition.body);
      expectSuccess(created, `TC21 create_promo ${definition.name}`);
      const promotionId = created.responseBody?.data?.promotion?.promotion_id;
      const badgeId = findValue(created.responseBody?.data?.promotion?.badge, 'badge_id');
      expect(promotionId, `${definition.name} create_promo should return promotion_id`).not.toBeNull();
      expect(promotionId, `${definition.name} create_promo should return promotion_id`).not.toBeUndefined();
      expect(badgeId, `${definition.name} create_promo should return badge_id`).toBe(definition.body.badge[0].badge_id);
      expect(created.responseBody?.data?.promotion?.promotion_template).toBe(definition.template);
      expect(created.responseBody?.data?.promotion?.start_date).toBe(EXPECTED_START_DATE);
      expect(created.responseBody?.data?.promotion?.end_date).toBe(EXPECTED_END_DATE);
      const record = { ...definition, promotionId, badgeId, promotion: definition.body };
      promotions.push(record);
      saveState();
      reportSteps.push({
        name: `create_promo ${definition.name}`,
        expected: `HTTP 200, code success, promotion_id มีค่า, template=${definition.template}, badge_id=${badgeId}`,
        actual: `HTTP ${created.response.status()}, code=${created.responseBody?.code}, promotion_id=${promotionId}, promotion_template=${created.responseBody?.data?.promotion?.promotion_template}, badge_id=${badgeId}`,
        requestBody: definition.body,
        status: created.response.status(),
        responseBody: created.responseBody,
      });

      const updateBody = { ...definition.body, promotion_id: promotionId };
      // eslint-disable-next-line no-await-in-loop
      const updated = await apiClient.updatePromo(request, SELLER_ID, updateBody);
      expectSuccess(updated, `TC21 update_promo ${definition.name}`);
      expect(updated.responseBody?.data?.promotion?.promotion_id).toBe(promotionId);
      expect(updated.responseBody?.data?.promotion?.promotion_template).toBe(definition.template);
      expect(findValue(updated.responseBody?.data?.promotion?.badge, 'badge_id')).toBe(badgeId);
      reportSteps.push({
        name: `update_promo ${definition.name}`,
        expected: `HTTP 200, code success, promotion_id=${promotionId}, template=${definition.template}, badge_id=${badgeId}`,
        actual: `HTTP ${updated.response.status()}, code=${updated.responseBody?.code}, promotion_id=${updated.responseBody?.data?.promotion?.promotion_id}, promotion_template=${updated.responseBody?.data?.promotion?.promotion_template}, badge_id=${findValue(updated.responseBody?.data?.promotion?.badge, 'badge_id')}`,
        requestBody: updateBody,
        status: updated.response.status(),
        responseBody: updated.responseBody,
      });
    }

    for (const record of promotions) {
      // eslint-disable-next-line no-await-in-loop
      const detail = await getPromoDetailWhenAvailable(request, record.promotionId);
      const entry = detail.responseBody?.data?.promotions?.find(
        (item) => item.promotion?.promotion_id === record.promotionId,
      );
      expect(entry, `get_promo_detail should return ${record.name} promotion_id=${record.promotionId}`).toBeTruthy();
      expect(entry.promotion.promotion_template).toBe(record.template);
      expect(findValue(entry.promotion.badge, 'badge_id')).toBe(record.badgeId);
      expect(entry.badge?.product_id).toContain(record.productId);
      record.promotion = entry.promotion;
      saveState();
      reportSteps.push({
        name: `get_promo_detail ${record.name}`,
        expected: `HTTP 200, code success, promotion_id=${record.promotionId}, template=${record.template}, badge_id=${record.badgeId}`,
        actual: `HTTP ${detail.response.status()}, code=${detail.responseBody?.code}, promotion_id=${entry.promotion.promotion_id}, promotion_template=${entry.promotion.promotion_template}, badge_id=${findValue(entry.promotion.badge, 'badge_id')}`,
        requestBody: { promotion_ids: [record.promotionId] },
        status: detail.response.status(),
        responseBody: detail.responseBody,
      });
    }

    const queryBody = {
      // Send the same eligibility and product context as the normal badge
      // workflow so the query service evaluates the BUY_X promotion for these
      // products instead of treating them as ineligible/underspecified.
      products: definitions.map(({ productId }) => ({
        product_id: productId,
        seller_id: SELLER_ID,
        collection_ids: [],
        category_ids: [],
        shipping_method_id: 1,
        is_eligible_for_promotion: 1,
      })),
    };
    const maxAttempts = 10;
    let query;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      // eslint-disable-next-line no-await-in-loop
      query = await apiClient.queryProductsBadge(request, SELLER_ID, queryBody);
      expectSuccess(query, 'TC21 query_products_badge');
      const products = query.responseBody?.data?.products || [];
      const ready = promotions.every((record) => {
        const product = products.find((item) => item.product_id === record.productId);
        const detail = product?.promotion_detail?.find((item) => item.promotion_id === record.promotionId);
        const hasPromotion = product?.promotion_id?.includes(record.promotionId) || false;
        const hasDetail = Boolean(detail);
        const badgeMatches = product?.badge?.includes(record.badgeId) || false;
        if (!record.hasBadge) {
          return Boolean(product) && !hasPromotion && !hasDetail && !badgeMatches;
        }
        return product?.promotion_id?.includes(record.promotionId)
          && detail?.promotion_template === record.template
          && badgeMatches;
      });
      if (ready) break;
      if (attempt < maxAttempts) {
        // eslint-disable-next-line no-await-in-loop
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
    const queryProducts = query.responseBody?.data?.products || [];
    const queryActuals = promotions.map((record) => {
      const product = queryProducts.find((item) => item.product_id === record.productId);
      const matchingPromotion = product?.promotion_detail?.find((item) => item.promotion_id === record.promotionId);
      return `product_id=${record.productId}, promotion_id=${JSON.stringify(product?.promotion_id || [])}, promotion_template=${matchingPromotion?.promotion_template || 'ไม่มี (promotion ไม่คืนจาก query)'}, badges=${JSON.stringify(product?.badge || [])}`;
    });
    reportSteps.push({
      name: 'query_products_badge',
      expected: `HTTP 200, code success; TOTAL_BILL promotion_id=[], ไม่มี promotion_template และ badge_id; BUY_X ต้องมี promotion_id=${promotions[1]?.promotionId}, template=${promotions[1]?.template}, badge_id=${promotions[1]?.badgeId}`,
      actual: `HTTP ${query.response.status()}, code=${query.responseBody?.code}, ${queryActuals.join('; ')}`,
      requestBody: queryBody,
      status: query.response.status(),
      responseBody: query.responseBody,
    });
    expect(queryProducts.map((item) => item.product_id)).toEqual(expect.arrayContaining(definitions.map(({ productId }) => productId)));
    for (const record of promotions) {
      const product = queryProducts.find((item) => item.product_id === record.productId);
      expect(product, `query_products_badge should return product_id=${record.productId}`).toBeTruthy();
      const matchingPromotion = product.promotion_detail?.find((item) => item.promotion_id === record.promotionId);
      if (record.hasBadge) {
        expect(product.promotion_id, `BUY_X product_id=${record.productId} should return promotion_id=${record.promotionId}`).toContain(record.promotionId);
        expect(matchingPromotion, `BUY_X product_id=${record.productId} should return promotion detail`).toBeTruthy();
        expect(matchingPromotion.promotion_template).toBe(record.template);
        expect(product.badge, `BUY_X product should return badge_id=${record.badgeId}`).toContain(record.badgeId);
      } else {
        expect(product.promotion_id, 'TOTAL_BILL should not return any promotion IDs').toEqual([]);
        expect(matchingPromotion, 'TOTAL_BILL promotion should not appear in promotion_detail').toBeUndefined();
        expect(product.badge, 'TOTAL_BILL product should return no badges').toEqual([]);
      }
    }
  } finally {
    attachEndpointReport(reportSteps);
  }
}

async function deactivateTotalTemplatePromotions(request, testInfo) {
  const stateFile = teardownStatePath(testInfo.config.outputDir, 'TC21');
  const captured = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : null;
  test.skip(!captured?.promotions?.length, 'No TC21 promotions were captured for teardown');
  const reportSteps = [];
  for (const record of captured.promotions) {
    const body = {
      ...record.promotion,
      start_date: record.promotion.start_date.replace(/\D/g, ''),
      end_date: record.promotion.end_date.replace(/\D/g, ''),
      is_active: 0,
    };
    delete body.reference_id;
    delete body.group_id;
    body.condition = (body.condition || []).map(({ reference_tier_id, ...condition }) => condition);
    // eslint-disable-next-line no-await-in-loop
    const result = await apiClient.updatePromo(request, SELLER_ID, body);
    expectSuccess(result, `TC21 teardown ${record.name}`);
    expect(result.responseBody?.data?.promotion?.promotion_id).toBe(record.promotionId);
    expect(result.responseBody?.data?.promotion?.is_active).toBe(0);
    expect(findValue(result.responseBody?.data?.promotion?.badge, 'badge_id')).toBe(record.badgeId);
    reportSteps.push({
      name: `teardown update_promo ${record.name}`,
      expected: `HTTP 200, code success, promotion_id=${record.promotionId}, is_active=0, badge_id=${record.badgeId}`,
      actual: `HTTP ${result.response.status()}, code=${result.responseBody?.code}, promotion_id=${result.responseBody?.data?.promotion?.promotion_id}, is_active=${result.responseBody?.data?.promotion?.is_active}, badge_id=${findValue(result.responseBody?.data?.promotion?.badge, 'badge_id')}`,
      requestBody: body,
      status: result.response.status(),
      responseBody: result.responseBody,
    });
  }
  attachEndpointReport(reportSteps);
  if (fs.existsSync(stateFile)) fs.unlinkSync(stateFile);
}

const QUERY_BADGE_VALIDATION_CASES = [
  { id: 'TC01', title: 'No sending product_id (required field)', product: { seller_id: SELLER_ID }, expected: { code: 400, status: 'fail', message: 'Invalid Request Body', err_code: '', errors: null } },
  { id: 'TC02', title: 'Sending product_id with wrong type', product: { product_id: '1', seller_id: SELLER_ID }, expected: { code: 400, status: 'fail', message: 'Unable to parse request body', err_code: '', errors: null } },
  { id: 'TC03', title: 'Sending product_id with null', product: { product_id: null, seller_id: SELLER_ID }, expected: { code: 400, status: 'fail', message: 'Invalid Request Body', err_code: '', errors: null } },
  { id: 'TC04', title: 'No sending seller_id (required field)', product: { product_id: 1 }, expected: { code: 400, status: 'fail', message: 'Invalid Request Body', err_code: '', errors: null } },
  { id: 'TC05', title: 'Sending seller_id with wrong type', product: { product_id: 1, seller_id: String(SELLER_ID) }, expected: { code: 400, status: 'fail', message: 'Unable to parse request body', err_code: '', errors: null } },
  { id: 'TC06', title: 'Sending seller_id with null', product: { product_id: 1, seller_id: null }, expected: { code: 400, status: 'fail', message: 'Invalid Request Body', err_code: '', errors: null } },
  { id: 'TC07', title: 'Sending collection_ids with wrong type', product: { product_id: 1, seller_id: SELLER_ID, collection_ids: ['1'] }, expected: { code: 400, status: 'fail', message: 'Unable to parse request body', err_code: '', errors: null } },
  { id: 'TC08', title: 'Sending category_ids with wrong type', product: { product_id: 1, seller_id: SELLER_ID, category_ids: ['1'] }, expected: { code: 400, status: 'fail', message: 'Unable to parse request body', err_code: '', errors: null } },
  { id: 'TC09', title: 'Sending store_id with wrong type', product: { product_id: 1, seller_id: SELLER_ID, store_id: '1' }, expected: { code: 400, status: 'fail', message: 'Unable to parse request body', err_code: '', errors: null } },
  { id: 'TC10', title: 'Sending shipping_method_id with wrong type', product: { product_id: 1, seller_id: SELLER_ID, shipping_method_id: '1' }, expected: { code: 400, status: 'fail', message: 'Unable to parse request body', err_code: '', errors: null } },
  { id: 'TC11', title: 'Sending is_eligible_for_promotion with wrong type', product: { product_id: 1, seller_id: SELLER_ID, is_eligible_for_promotion: '1' }, expected: { code: 400, status: 'fail', message: 'Unable to parse request body', err_code: '', errors: null } },
  {
    id: 'TC12',
    title: 'Sending seller_id other than 92 or 93',
    product: { product_id: 1, seller_id: 95 },
    expectedHttpStatus: 200,
    expected: {
      code: 'success',
      data: {
        products: [{ product_id: 1, badge: [], promotion_id: [], promotion_detail: [] }],
        badges: [],
        promotion_ids: [],
      },
    },
  },
];

test.describe('Promotion badge query workflow', () => {
  for (const tc of QUERY_BADGE_VALIDATION_CASES) {
    test(`${tc.id}: ${tc.title}`, async ({ request }) => {
      const requestBody = { products: [tc.product] };
      const result = await apiClient.queryProductsBadge(request, SELLER_ID, requestBody);
      const actualSummary = `HTTP ${result.response.status()}, response=${JSON.stringify(result.responseBody)}`;
      attachEndpointReport([{
        name: 'query_products_badge',
        expected: `${tc.expectedHttpStatus !== undefined ? `HTTP ${tc.expectedHttpStatus}, ` : ''}${JSON.stringify(tc.expected)}`,
        actual: actualSummary,
        requestBody,
        status: result.response.status(),
        responseBody: result.responseBody,
      }]);
      if (tc.expectedHttpStatus !== undefined) {
        expect(result.response.status(), `${tc.id} HTTP status`).toBe(tc.expectedHttpStatus);
      }
      expect(result.responseBody, `${tc.id} response`).toMatchObject(tc.expected);
    });
  }

  test('TC13: Verify promotion_detail returns correct data for a single product with active promotion by required fields', async ({ request }, testInfo) => {
    await runPromotionWorkflow(request, testInfo, { caseId: 'TC13', createBody: buildPromotionBody() });
  });

  test('TC13_TEARDOWN: Deactivate promotion created by TC13', async ({ request }, testInfo) => {
    await deactivatePromotion(request, testInfo, 'TC13');
  });

  test('TC14: Verify promotion_detail returns correct data for a single product with active promotion by all fields', async ({ request }, testInfo) => {
    await runPromotionWorkflow(request, testInfo, { caseId: 'TC14', createBody: buildPromotionBody([product_id_1]) });
  });

  test('TC14_TEARDOWN: Deactivate promotion created by TC14', async ({ request }, testInfo) => {
    await deactivatePromotion(request, testInfo, 'TC14');
  });

  test('TC15: Verify promotion_detail returns correct data for a multi product with active promotion by all fields', async ({ request }, testInfo) => {
    await runPromotionWorkflow(request, testInfo, {
      caseId: 'TC15',
      createBody: buildMultiProductPromotionBody(),
      updateBodyFactory: (promotionId, body) => ({ ...body, promotion_id: promotionId }),
      queryOptions: { queryMaxAttempts: 30 },
    });
  });

  test('TC15_TEARDOWN: Deactivate promotion created by TC15', async ({ request }, testInfo) => {
    await deactivatePromotion(request, testInfo, 'TC15');
  });

  test('TC16: Verify promotion_detail not return promotion with exclude store_id', async ({ request }, testInfo) => {
    await runPromotionWorkflow(request, testInfo, {
      caseId: 'TC16',
      createBody: buildExcludedStorePromotionBody(),
      updateBodyFactory: (promotionId, body) => ({ ...body, promotion_id: promotionId }),
      queryOptions: { storeId: EXCLUDE_STORE_ID, expectNoPromotion: true },
    });
  });

  test('TC16_TEARDOWN: Deactivate promotion created by TC16', async ({ request }, testInfo) => {
    await deactivatePromotion(request, testInfo, 'TC16');
  });

  test('TC17: Verify promotion_detail returns following when is_eligible_for_promotion true or false', async ({ request }, testInfo) => {
    // TC17 can poll query_products_badge up to 30 times for each eligibility
    // value; give the workflow enough time for both queries and setup calls.
    test.setTimeout(60000);
    await runPromotionWorkflow(request, testInfo, {
      caseId: 'TC17',
      createBody: buildEligibilityPromotionBody(),
      updateBodyFactory: (promotionId, body) => ({ ...body, promotion_id: promotionId }),
      queryOptions: {
        storeId: EXCLUDE_STORE_ID,
        eligibilityValues: [1, 0],
        noPromotionForEligibilityValues: [0],
        queryMaxAttempts: 30,
      },
    });
  });

  test('TC17_TEARDOWN: Deactivate promotion created by TC17', async ({ request }, testInfo) => {
    await deactivatePromotion(request, testInfo, 'TC17');
  });

  test('TC18: Verify promotion_detail not returns when product_id not include any promotion', async ({ request }, testInfo) => {
    await runPromotionWorkflow(request, testInfo, {
      caseId: 'TC18',
      createBody: buildUnmatchedProductPromotionBody(),
      updateBodyFactory: (promotionId, body) => ({ ...body, promotion_id: promotionId }),
      queryOptions: {
        queryProductIds: [TC19_UNRELATED_PRODUCT_ID],
        minimalQueryProducts: true,
        expectNoPromotion: true,
        absentProductId: TC19_UNRELATED_PRODUCT_ID,
      },
    });
  });

  test('TC18_TEARDOWN: Deactivate promotion created by TC18', async ({ request }, testInfo) => {
    await deactivatePromotion(request, testInfo, 'TC18');
  });

  test('TC19: Verify promotion_detail returns correct data for some products with active promotion', async ({ request }, testInfo) => {
    await runPromotionWorkflow(request, testInfo, {
      caseId: 'TC19',
      createBody: buildSomeProductPromotionBody(),
      updateBodyFactory: (promotionId, body) => ({ ...body, promotion_id: promotionId }),
      queryOptions: {
        minimalQueryProducts: true,
        queryMaxAttempts: 30,
        productExpectations: (createdProductIds) => [
          { productId: createdProductIds[0], expectPromotion: true },
          { productId: createdProductIds[1], expectPromotion: true },
          { productId: TC19_UNRELATED_PRODUCT_ID, expectPromotion: false },
        ],
      },
    });
  });

  test('TC19_TEARDOWN: Deactivate promotion created by TC19', async ({ request }, testInfo) => {
    await deactivatePromotion(request, testInfo, 'TC19');
  });

  test('TC20: Verify promotion_detail returns correct data for duplicated product_id', async ({ request }, testInfo) => {
    await runPromotionWorkflow(request, testInfo, {
      caseId: 'TC20',
      createBody: buildDuplicateProductPromotionBody(),
      updateBodyFactory: (promotionId, body) => ({ ...body, promotion_id: promotionId }),
      queryOptions: {
        queryProductIds: [product_id_1, product_id_1],
        minimalQueryProducts: true,
        expectDuplicateResults: true,
        productExpectations: [
          { productId: product_id_1, expectPromotion: true },
          { productId: product_id_1, expectPromotion: true },
        ],
      },
    });
  });

  test('TC20_TEARDOWN: Deactivate promotion created by TC20', async ({ request }, testInfo) => {
    await deactivatePromotion(request, testInfo, 'TC20');
  });

  test('TC21: Verify that query_product_badge not working with TOTAL template', async ({ request }, testInfo) => {
    await runTotalTemplateWorkflow(request, testInfo);
  });

  test('TC21_TEARDOWN: Deactivate promotions created by TC21', async ({ request }, testInfo) => {
    await deactivateTotalTemplatePromotions(request, testInfo);
  });
});
