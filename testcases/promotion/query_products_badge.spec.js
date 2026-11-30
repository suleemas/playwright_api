const { test } = require('@playwright/test');
const queryCases = require('../../dataset/promotion/query-products-badge-data.json');
const assertions = require('../../commons/promotion/query-products-badge-assertions');
const apiClient = require('../../commons/promotion/promotion-service-client');
const {
  createPostmanATid,
  createPromotionDates,
} = require('../../commons/promotion/postman-flow-helpers');
const {
  variablesFromCreateResponse,
  variablesFromPromoDetailResponse,
} = require('../../commons/promotion/query-products-badge-helpers');

const CREATE_PATH = '/promotion/create_promo';
const DETAIL_PATH = '/promotion/v2/get_promo_detail';

function promotionSuffix(testCaseId, index) {
  return testCaseId === 'TC21' ? `_${index}` : '';
}

function throwFailures(failures, testCaseId) {
  if (failures.length === 1) throw failures[0];
  if (failures.length > 1) {
    throw new AggregateError(failures, `query_products_badge flow failed for ${testCaseId}`);
  }
}

for (const testCase of queryCases.cases) {
  test.describe('Promotion query_products_badge', () => {
    test(`${testCase.id}: ${testCase.title}`, async ({ request }) => {
      test.setTimeout(120000);
      const variables = { qa_hpc_first_product_ids: '' };
      const preFailures = [];
      const queryFailures = [];
      const postFailures = [];
      let createCount = 0;
      let activeSuffix = '';

      for (const definition of testCase.pre) {
        const isCreate = definition.path === CREATE_PATH;
        if (isCreate) {
          createCount += 1;
          activeSuffix = promotionSuffix(testCase.id, createCount);
        }
        const suffix = isCreate || definition.path === DETAIL_PATH ? activeSuffix : '';

        try {
          const requestVariables = {
            ...variables,
            collection_ATid: createPostmanATid(),
          };
          if (isCreate) Object.assign(requestVariables, createPromotionDates());
          Object.assign(variables, requestVariables);

          await test.step(`Pre-Step: ${definition.name}`, async () => {
            const result = await apiClient.postPromotionRequest(
              request,
              definition,
              requestVariables,
            );
            assertions.expectSuccess(result, definition.name, preFailures);
            if (isCreate) {
              Object.assign(
                variables,
                variablesFromCreateResponse(result.body, suffix, testCase.id === 'TC21'),
              );
              await test.step('Wait 3000ms after create_promo', async () => {
                await new Promise((resolve) => setTimeout(resolve, 3000));
              });
            } else if (testCase.id === 'TC21') {
              assertions.expectTotalPromoDetailResponse(
                result.body,
                suffix,
                variables,
                preFailures,
              );
            } else {
              Object.assign(
                variables,
                variablesFromPromoDetailResponse(result.body, suffix),
              );
            }
          });
        } catch (error) {
          preFailures.push(error);
        }
      }

      for (const definition of testCase.test) {
        const requestVariables = {
          ...variables,
          collection_ATid: createPostmanATid(),
        };
        Object.assign(variables, requestVariables);

        try {
          await test.step(`Test-Step: ${definition.name}`, async () => {
            const result = await apiClient.postPromotionRequest(
              request,
              definition,
              requestVariables,
            );
            assertions.expectQueryResponse(
              result,
              testCase,
              requestVariables,
              queryFailures,
            );
          });
        } catch (error) {
          queryFailures.push(error);
        }
      }

      for (const [index, definition] of testCase.post.entries()) {
        const suffix = promotionSuffix(testCase.id, index + 1);
        const requestVariables = {
          ...variables,
          collection_ATid: createPostmanATid(),
        };
        Object.assign(variables, requestVariables);

        try {
          await test.step(`Post-Step: ${definition.name}`, async () => {
            const result = await apiClient.postPromotionRequest(
              request,
              definition,
              requestVariables,
            );
            assertions.expectUpdateResponse(
              result,
              testCase,
              requestVariables,
              suffix,
              postFailures,
            );
          });
          await test.step('Wait 3000ms after update_promo', async () => {
            await new Promise((resolve) => setTimeout(resolve, 3000));
          });
        } catch (error) {
          postFailures.push(error);
        }
      }

      throwFailures([...preFailures, ...queryFailures, ...postFailures], testCase.id);
    });
  });
}
