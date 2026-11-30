import { test, expect } from '@playwright/test';
const { USO_ENDPOINTS_search_id } = require('../../endpoints/uso/search-product-id/endpoints.js');

test.describe('search product_id', () => {
  test('invalid product_id', async ({ request }) => {
    const invalidProductId = '0';
    const response = await request.post(`${USO_ENDPOINTS_search_id.searchIdUrl}${invalidProductId}`, {
      headers: {
        'Content-Type': 'application/json',
      },
      data: {
        name: 'นม',
        description: 'นมสดพาสเจอร์ไรส์ กล่อง 200ml',
        offset: 0,
        limit: 2,
      },
    });
    expect(response.status()).toBe(400);
    const body = await response.json();
    // Verify response structure
    expect(body).toHaveProperty('status', 'failed');
    expect(body).toHaveProperty('message', 'Invalid product_id');
    expect(body).toHaveProperty('data');
    expect(body.data).toEqual([]);
    expect(body).toHaveProperty('total', 0);
    console.log('Response Body:', JSON.stringify(body, null, 2));
  });

  test('valid product_id', async ({ request }) => {
    const validProductId = '1527745'; 
    const response = await request.post(`${USO_ENDPOINTS_search_id.searchIdUrl}${validProductId}`, {
      headers: {
        'Content-Type': 'application/json',
      },
      data: {
        name: 'นม',
        description: 'นมสดพาสเจอร์ไรส์ กล่อง 200ml',
        offset: 0,
        limit: 2,
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.status).toBe('success');
    console.log('Response Body:', JSON.stringify(body, null, 2));
  });
});