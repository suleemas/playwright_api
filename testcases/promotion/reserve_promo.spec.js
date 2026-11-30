const { test } = require('@playwright/test');
const promotionFlow = require('../../dataset/promotion/postman-request-data.json');
const assertions = require('../../commons/promotion/promotion-flow-assertions');
const apiClient = require('../../commons/promotion/promotion-service-client');
const {
  createPromotionRequestVariables,
  promotionContextFromResponse,
} = require('../../commons/promotion/postman-flow-helpers');

for (const [flowIndex, flow] of promotionFlow.promotionTypes.entries()) {
  const testCaseId = `TC_${String(flowIndex + 1).padStart(2, '0')}`;

  test.describe(`Promotion ${flow.template}`, () => {
    test(`${testCaseId}: ${flow.template} create, reserve, and update flow`, async ({ request }) => {
      test.setTimeout(120000);
      const variables = {};
      for (const name of [
        'scenario',
        'qa_hpc_coupon_1',
        'qa_hpc_coupon_2',
        'qa_hpc_coupon_3',
      ]) {
        if (process.env[name] !== undefined) variables[name] = process.env[name];
      }
      const promotionContexts = new Map();
      const requestFailures = [];
      const reserveFailures = [];

      for (const [index, definition] of flow.create.entries()) {
        const suffix = `_${index + 1}`;
        const isCreate = definition.path === '/promotion/create_promo';
        const requestVariables = createPromotionRequestVariables(variables);
        Object.assign(variables, requestVariables);

        try {
          await test.step(`Pre-Step: ${definition.name}`, async () => {
            const result = await apiClient.postPromotionRequest(
              request,
              definition,
              requestVariables,
            );
            const context = promotionContextFromResponse(
              result.body,
              suffix,
              result.response,
              variables,
            );
            Object.assign(variables, context.variables);
            promotionContexts.set(suffix, context.promotion);
          });
          if (isCreate) {
            await test.step('Wait 3000ms after create_promo', async () => {
              await new Promise((resolve) => setTimeout(resolve, 1500));
            });
          }
        } catch (error) {
          requestFailures.push(error);
        }
      }

      for (const definition of flow.reserve) {
        const requestVariables = { ...variables };

        try {
          await test.step(`Test-Step: ${definition.name}`, async () => {
            const result = await apiClient.postPromotionRequest(
              request,
              definition,
              requestVariables,
            );
            assertions.expectReserveResponse(
              result,
              definition,
              promotionContexts,
              reserveFailures,
              requestVariables.scenario,
            );
          });
        } catch (error) {
          requestFailures.push(error);
        }
      }

      const updateFailures = [];
      for (const [index, definition] of flow.update.entries()) {
        const suffix = `_${index + 1}`;
        try {
          const requestVariables = createPromotionRequestVariables(variables);
          Object.assign(variables, requestVariables);
          await test.step(`Post-Step: ${definition.name}`, async () => {
            const result = await apiClient.postPromotionRequest(
              request,
              definition,
              requestVariables,
            );
            assertions.expectUpdateSuccess(result, definition);
          });
          // await test.step('Wait 3000ms after update_promo', async () => {
          //   await new Promise((resolve) => setTimeout(resolve, 3000));
          // });
        } catch (error) {
          updateFailures.push(error);
        }
      }

      const failures = [...requestFailures, ...reserveFailures, ...updateFailures];
      if (failures.length === 1) {
        throw failures[0];
      }
      if (failures.length > 1) {
        throw new AggregateError(failures, `Promotion flow failed for ${flow.template}`);
      }
    });
  });
}
