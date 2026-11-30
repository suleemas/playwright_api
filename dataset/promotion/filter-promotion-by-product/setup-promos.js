// 18 fixture promotions, transcribed from the AZP-15476 QA spec sheet
// (cells C2-C19), used to seed data for the filter_promotion_by_product
// TCs in filter-test-cases.js. Each one is built from a shared template
// (baseCondition/baseValue/buildPromo) with only the per-promo
// differences the spec actually calls out ("// Test Key" comments in the
// sheet) applied as overrides, instead of copy-pasting ~40 fields 18
// times.
//
// The sheet's "{{endDateValue}}" placeholder (cell D1: "endDateValue =
// วันที่ปัจจุบัน" -- "today's date") is resolved at request time via
// todayEndOfDayString(), both on create and on the one mid-point update
// every promo gets (see testcases/.../promotion-filter-promotion-by-product.spec.js).
// start_date values are left exactly as literal strings from the sheet
// (20260219/20/21235959) since they anchor the start_date_before/
// end_date_after filter TCs, not "today".

const SELLER_ID = 93;

function todayEndOfDayString() {
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}235959`;
}

function baseCondition(overrides = {}) {
  return {
    condition_item_list: [],
    condition_cat_list: [],
    condition_product_group_list: [],
    condition_payment: [],
    condition_delivery_type: [],
    condition_item_qty: 0,
    condition_item_price: 50.0,
    condition_total_bill_price: 0,
    condition_point: 0,
    exclude_item_list: [],
    exclude_cat_list: [],
    exclude_product_group_list: [],
    ...overrides,
  };
}

function baseValue(overrides = {}) {
  return {
    free_item_list: [],
    free_item_qty: 0.0,
    bill_discount: 0.0,
    bill_discount_percent: 0.0,
    bill_discount_cap: 0.0,
    delivery_discount: 0.0,
    product_discount: 0.0,
    pwp_qty: 0.0,
    pwp_products: [],
    subsidize_ratio: { product: 0.0, free_product: 0.0 },
    stamp_earn: 0.0,
    fix_product_price: 0.0,
    fix_batch_price: 0.0,
    point_earn: 0.0,
    ...overrides,
  };
}

function buildPromo({
  name,
  startDate,
  thailandTh,
  thailandEn,
  extraTop = {},
  conditionOverrides = {},
  valueOverrides = {},
}) {
  return {
    seller_id: SELLER_ID,
    promotion_name: name,
    promotion_description: 'for 15476 filter promotion by products',
    start_date: startDate,
    end_date: todayEndOfDayString(),
    priority: 1000,
    opt_item_out: false,
    usage_per_cart: -1,
    qty: -1,
    is_active: true,
    coupon: [],
    is_single_coupon: false,
    usage_per_member: -1,
    payment_method_id: [],
    payment_provider: [],
    credit_card_type_id: [],
    include_store_id: [],
    exclude_store_id: [],
    badge: [],
    shipping_method_id: [],
    device_method_id: [],
    membership_type: [],
    max_purchase_count: -1,
    brand_id: -1,
    promotion_template: 'BUY_X_TO_PRICE_GET_POINT',
    condition: [baseCondition(conditionOverrides)],
    value: [baseValue(valueOverrides)],
    event_no: '',
    coupon_number: '',
    discount_code: '',
    promotion_metadata: {
      thailand_th: thailandTh,
      thailand_en: thailandEn,
      campaign_name: 'สินค้าพิเศษรับคะแนน',
    },
    ...extraTop,
  };
}

// Position (1-18) matches the sheet's own "promotion id ตัวที่ N" /
// "ที่ N" numbering used throughout filter-test-cases.js -- NOT the
// literal server-assigned promotion_id (that's reseedable/server-
// assigned, captured fresh at create time, same lesson as cominv's
// store_id rewrite).
const PROMOTION_SETUP = [
  // 1. Promo 01: Start Today + End Today
  buildPromo({
    name: 'Promo 01: Start Today + End Today',
    startDate: '20260220235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 1 คะแนน',
    thailandEn: 'Buy category free 1 extra point',
    conditionOverrides: { condition_item_list: [1547601] },
    valueOverrides: { point_earn: 1.0 },
  }),
  // 2. Promo 02: Start Today + End Before
  buildPromo({
    name: 'Promo 02: Start Today + End Before',
    startDate: '20260220235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 2 คะแนน',
    thailandEn: 'Buy category free 2 extra point',
    conditionOverrides: { condition_item_list: [1547601] },
    valueOverrides: { point_earn: 2.0 },
  }),
  // 3. Promo 03: Start Today + End After
  buildPromo({
    name: 'Promo 03: Start Today + End After',
    startDate: '20260220235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 3 คะแนน',
    thailandEn: 'Buy category free 3 extra point',
    conditionOverrides: { condition_item_list: [1547601], condition_cat_list: [1547601] },
    valueOverrides: { point_earn: 3.0 },
  }),
  // 4. Promo 04: Start After + End Today
  buildPromo({
    name: 'Promo 04: Start After + End Today',
    startDate: '20260219235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 4 คะแนน',
    thailandEn: 'Buy category free 4 extra point',
    conditionOverrides: { condition_item_list: [1547601] },
    valueOverrides: { point_earn: 4.0 },
  }),
  // 5. Promo 05: Start After + End Before
  buildPromo({
    name: 'Promo 05: Start After + End Before',
    startDate: '20260221235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 5 คะแนน',
    thailandEn: 'Buy category free 5 extra point',
    conditionOverrides: { condition_item_list: [1547601] },
    valueOverrides: { point_earn: 5.0 },
  }),
  // 6. Promo 06: Start After + End After
  buildPromo({
    name: 'Promo 06: Start After + End After',
    startDate: '20260221235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 7 คะแนน',
    thailandEn: 'Buy category free 7 extra point',
    conditionOverrides: { condition_item_list: [1547601, 1547602] },
    valueOverrides: { point_earn: 7.0 },
  }),
  // 7. Promo 07: Start Before + End Today
  buildPromo({
    name: 'Promo 07: Start Before + End Today',
    startDate: '20260219235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 7 คะแนน',
    thailandEn: 'Buy category free 7 extra point',
    conditionOverrides: { condition_item_list: [1547601, 1547602], condition_cat_list: [1547601] },
    valueOverrides: { point_earn: 7.0 },
  }),
  // 8. Promo 08: Start Before + End After
  buildPromo({
    name: 'Promo 08: Start Before + End After',
    startDate: '20260219235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 8 คะแนน',
    thailandEn: 'Buy category free 8 extra point',
    conditionOverrides: { condition_item_list: [1547601], condition_cat_list: [1547601, 1547602] },
    valueOverrides: { point_earn: 8.0 },
  }),
  // 9. Promo 09: Start Before + End Before
  buildPromo({
    name: 'Promo 09: Start Before + End Before',
    startDate: '20260219235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 9 คะแนน',
    thailandEn: 'Buy category free 9 extra point',
    conditionOverrides: { condition_item_list: [1547601] },
    valueOverrides: { point_earn: 9.0 },
  }),
  // 10. Promo 10: is_use_with_eligible_for_promotion = true  (Test Key)
  buildPromo({
    name: 'Promo 10: is_use_with_eligible_for_promotion = true',
    startDate: '20260219235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 10 คะแนน',
    thailandEn: 'Buy category free 10 extra point',
    extraTop: { is_use_with_eligible_for_promotion: 1 },
    conditionOverrides: { condition_item_list: [1547601] },
    valueOverrides: { point_earn: 10.0 },
  }),
  // 11. Promo 11 -- promotion_template: BUY_X_TO_PRICE_GET_STAMP (Test Key)
  buildPromo({
    name: 'Promo 11: Start Before + End After',
    startDate: '20260219235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 11 ดวง',
    thailandEn: 'Buy category free 11 extra stamps',
    extraTop: { promotion_template: 'BUY_X_TO_PRICE_GET_STAMP' },
    conditionOverrides: { condition_item_list: [1547601] },
    valueOverrides: { stamp_earn: 11.0, point_earn: 0.0 },
  }),
  // 12. Promo 12 -- is_active: false (Test Key)
  buildPromo({
    name: 'Promo 12: Start Before + End After',
    startDate: '20260219235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 12 คะแนน',
    thailandEn: 'Buy category free 12 extra points',
    extraTop: { is_active: false },
    conditionOverrides: { condition_item_list: [1547601] },
    valueOverrides: { point_earn: 12.0 },
  }),
  // 13. Promo 13 -- shipping_method_id: [1] (Test Key)
  buildPromo({
    name: 'Promo 13: Start After + End After',
    startDate: '20260221235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 13 คะแนน',
    thailandEn: 'Buy category free 13 extra point',
    extraTop: { shipping_method_id: [1] },
    conditionOverrides: { condition_item_list: [1547601, 1547602] },
    valueOverrides: { point_earn: 13.0 },
  }),
  // 14. Promo 13.5 -- shipping_method_id: [2] (Test Key)
  buildPromo({
    name: 'Promo 13.5: Start Before + End Today',
    startDate: '20260219235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 13.5 คะแนน',
    thailandEn: 'Buy category free 13.5 extra point',
    extraTop: { shipping_method_id: [2] },
    conditionOverrides: { condition_item_list: [1547601, 1547602], condition_cat_list: [1547601] },
    valueOverrides: { point_earn: 13.5 },
  }),
  // 15. Promo 14 -- exclude_store_id: [999999999] (Test Key)
  buildPromo({
    name: 'Promo 14: Start Before + End Today',
    startDate: '20260219235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 14 คะแนน',
    thailandEn: 'Buy category free 14 extra point',
    extraTop: { exclude_store_id: [999999999] },
    conditionOverrides: { condition_item_list: [1547601, 1547602], condition_cat_list: [1547601] },
    valueOverrides: { point_earn: 14.0 },
  }),
  // 16. Promo 15 -- condition_cat_list: [999999] (Test Key), NO item list
  buildPromo({
    name: 'Promo 15: Start Before + End Today',
    startDate: '20260219235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 15 คะแนน',
    thailandEn: 'Buy category free 15 extra point',
    conditionOverrides: { condition_item_list: [], condition_cat_list: [999999] },
    valueOverrides: { point_earn: 15.0 },
  }),
  // 17. "Test Bug filter by product" #1 -- shipping_method_id: [1] (Test Key)
  // Named after the Jira ticket (AZP-15476) this whole sheet is about --
  // see filter-test-cases.js TC_shipping_method_1, where this promo is
  // (per the user, 2026-11-16) a CONFIRMED/known bug: it's expected to
  // show up even though its condition_item_list is empty and the test
  // request carries no category filter, so by every other TC's matching
  // rule it should NOT match.
  buildPromo({
    name: 'Test Bug filter by product',
    startDate: '20260221235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 13 คะแนน',
    thailandEn: 'Buy category free 13 extra point',
    extraTop: { shipping_method_id: [1] },
    conditionOverrides: { condition_item_list: [], condition_cat_list: [1547601] },
    valueOverrides: { point_earn: 13.0 },
  }),
  // 18. "Test Bug filter by product" #2 -- shipping_method_id: [2] (Test Key)
  // Symmetric counterpart of #17, but per the spec/user confirmation the
  // bug does NOT manifest for shipping_method_id=2 -- #18 is expected to
  // stay excluded everywhere.
  buildPromo({
    name: 'Test Bug filter by product',
    startDate: '20260221235959',
    thailandTh: 'ซื้อพิเศษรับเพิ่ม 13 คะแนน',
    thailandEn: 'Buy category free 13 extra point',
    extraTop: { shipping_method_id: [2] },
    conditionOverrides: { condition_item_list: [], condition_cat_list: [1547601] },
    valueOverrides: { point_earn: 13.0 },
  }),
];

// Final "close out" update applied to all 18 promos AFTER the
// filter_promotion_by_product TCs finish running (per A40's intent, but
// with the literal end_date Fuji originally gave on 2026-11-16 --
// OVERRIDING the sheet's own literal "20261116235959" in A40).
//
// NOTE (2026-11-16, found on a real run): Fuji's original value for this
// ("20260221235959") is EXACTLY equal to the start_date of 5 of the 18
// promos (#5, #6, #13, #17, #18 -- the "Start After" ones). The API
// rejects end_date == start_date as "Invalid Request Body (Validation)"
// (error_code 41400) -- it requires end_date to be strictly after
// start_date. Bumped one day later (per Fuji) so it's safely after every
// one of the 18 promos' start_date (latest is 20260221235959).
const FINAL_CLOSE_UPDATE = {
  is_active: false,
  end_date: '20260222235959',
};

module.exports = {
  SELLER_ID,
  todayEndOfDayString,
  PROMOTION_SETUP,
  FINAL_CLOSE_UPDATE,
};
