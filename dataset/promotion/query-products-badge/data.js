const SELLER_ID = Number(process.env.SELLER_ID || 1029);
const product_id_1 = 14035;
const product_id_2 = 14059;
const product_id_3 = 14060;
const product_id_4 = 14077;
const product_id_5 = 14053;
const product_id_6 = 14061;
const TC19_UNRELATED_PRODUCT_ID = 9999;
const TC21_TOTAL_PRODUCT_ID = 140320;
const TC21_BUY_X_PRODUCT_ID = 140321;
const BADGE_ID = Number(process.env.PROMOTION_BADGE_ID || 13015);
const MULTI_PRODUCT_BADGE_ID = Number(process.env.MULTI_PRODUCT_BADGE_ID || 1405901);
const EXCLUDED_STORE_PRODUCT_ID = product_id_4;
const EXCLUDE_STORE_ID = Number(process.env.PROMOTION_EXCLUDE_STORE_ID || 9999);
const ELIGIBILITY_PRODUCT_ID = product_id_5;
const UNMATCHED_PROMOTION_PRODUCT_ID = product_id_6;
// The API request body expects compact timestamps, while its response
// serializes those values as YYYY-MM-DD HH:mm:ss.
const START_DATE = process.env.QA_HPC_START_DATE || '20261116000000';
const END_DATE = process.env.QA_HPC_END_DATE || '20271116212700';
const EXPECTED_START_DATE = '2026-11-16 00:00:00';
const EXPECTED_END_DATE = '2027-11-16 21:27:00';

function buildPromotionBody(conditionItemList = [product_id_1]) {
  return {
    seller_id: SELLER_ID,
    promotion_name: 'ซื้อ 2 ชิ้นถูกกว่า',
    promotion_description: 'เมื่อซื้อฮาริโบ โกล์ดแบร์ 2 ถุง ปกติ 50 บาท เหลือ 45 บาท',
    start_date: START_DATE,
    end_date: END_DATE,
    priority: 1,
    opt_item_out: false,
    usage_per_cart: -1,
    qty: -1,
    is_active: true,
    coupon: [],
    is_coupon_template: false,
    coupon_category: 1,
    is_single_coupon: false,
    usage_per_member: -1,
    payment_method_id: [],
    payment_provider: [],
    credit_card_type_id: [],
    include_store_id: [],
    exclude_store_id: [],
    badge: [{ badge_id: BADGE_ID }],
    shipping_method_id: [],
    device_method_id: [],
    membership_type: [],
    max_purchase_count: -1,
    brand_id: -1,
    promotion_template: 'SAME_PRODUCT_GET_DISCOUNT',
    condition: [{
      condition_item_list: conditionItemList,
      condition_cat_list: [],
      condition_collection_list: [],
      condition_payment: [],
      condition_delivery_type: [],
      condition_item_qty: 2,
      condition_item_price: 0,
      condition_total_bill_price: 0,
      condition_point: 0,
      exclude_item_list: [],
      exclude_cat_list: [],
      exclude_collection_list: [],
    }],
    value: [{
      free_item_list: [],
      free_item_qty: 0,
      bill_discount: 5,
      bill_discount_percent: 0,
      bill_discount_cap: 0,
      delivery_discount: 0,
      product_discount: 0,
      pwp_qty: 0,
      pwp_products: [],
      subsidize_ratio: { product: 0, free_product: 0 },
      point_earn: 0,
    }],
    promotion_metadata: {
      promotion_condition_th: 'กรุณาเพิ่มสินค้าเดียวกันเพื่อรับโปรโมชั่น',
      promotion_label_th: 'ซื้อ 2 ชิ้น 45 บาท',
      promotion_description_en: 'Buy 2 for 45 Baht',
      promotion_description_th: 'ซื้อ 2 ชิ้น 45 บาท',
      promotion_condition_en: 'Please add the same product to get the promotion',
      promotion_label_en: 'Buy 2 for 45 Baht',
    },
    event_no: '',
    coupon_number: '',
    discount_code: '',
    is_use_with_eligible_for_promotion: true,
  };
}

function buildMultiProductPromotionBody() {
  const body = buildPromotionBody([product_id_1, product_id_2, product_id_3]);
  body.promotion_description = 'เมื่อซื้อมะเดี่ยว น้ำพริกหมูกระจก 2 ถุง ปกติ 500 บาท เหลือ 300 บาท';
  body.badge = [{ badge_id: MULTI_PRODUCT_BADGE_ID }];
  body.shipping_method_id = [1];
  body.value[0].bill_discount = 200;
  body.promotion_metadata = {
    promotion_condition_th: 'กรุณาเพิ่มสินค้าเดียวกันเพื่อรับโปรโมชั่น',
    promotion_label_th: 'ซื้อ 2 ชิ้น 300 บาท',
    promotion_description_en: 'Buy 2 for 300 Baht',
    promotion_description_th: 'ซื้อ 2 ชิ้น 300 บาท',
    promotion_condition_en: 'Please add the same product to get the promotion',
    promotion_label_en: 'Buy 2 for 300 Baht',
  };
  return body;
}

function buildExcludedStorePromotionBody() {
  const body = buildPromotionBody([EXCLUDED_STORE_PRODUCT_ID]);
  body.promotion_description = 'เมื่อซื้อครีมนารา บูสบูส 2 กระปุก ปกติ 549 บาท เหลือ 499 บาท';
  body.exclude_store_id = [EXCLUDE_STORE_ID];
  body.badge = [{ badge_id: MULTI_PRODUCT_BADGE_ID }];
  body.shipping_method_id = [1];
  body.value[0].bill_discount = 50;
  body.promotion_metadata = {
    promotion_condition_th: 'กรุณาเพิ่มสินค้าเดียวกันเพื่อรับโปรโมชั่น',
    promotion_label_th: 'ซื้อ 2 ชิ้น 499 บาท',
    promotion_description_en: 'Buy 2 for 499 Baht',
    promotion_description_th: 'ซื้อ 2 ชิ้น 499 บาท',
    promotion_condition_en: 'Please add the same product to get the promotion',
    promotion_label_en: 'Buy 2 for 499 Baht',
  };
  return body;
}

function buildEligibilityPromotionBody() {
  const body = buildPromotionBody([ELIGIBILITY_PRODUCT_ID]);
  body.promotion_description = 'เมื่อซื้อนูเทลล่าช็อกโกบานาน่าปั่น 1 แก้ว และเครื่องดื่มอีก 1 รายการ';
  body.badge = [{ badge_id: MULTI_PRODUCT_BADGE_ID }];
  body.promotion_metadata = {
    promotion_condition_th: 'กรุณาเพิ่มสินค้าเดียวกันเพื่อรับโปรโมชั่น',
    promotion_label_th: 'ซื้อ 2 ชิ้น 80 บาท',
    promotion_description_en: 'Buy 2 for 80 Baht',
    promotion_description_th: 'ซื้อ 2 ชิ้น 80 บาท',
    promotion_condition_en: 'Please add the same product to get the promotion',
    promotion_label_en: 'Buy 2 for 80 Baht',
  };
  return body;
}

function buildUnmatchedProductPromotionBody() {
  const body = buildPromotionBody([UNMATCHED_PROMOTION_PRODUCT_ID]);
  body.promotion_description = 'เมื่อซื้อวอล์ท โมจิ ไอศกรีม';
  body.badge = [{ badge_id: MULTI_PRODUCT_BADGE_ID }];
  body.promotion_metadata = {
    promotion_condition_th: 'กรุณาเพิ่มสินค้าเดียวกันเพื่อรับโปรโมชั่น',
    promotion_label_th: 'ซื้อ 2 ชิ้น 60 บาท',
    promotion_description_en: 'Buy 2 for 60 Baht',
    promotion_description_th: 'ซื้อ 2 ชิ้น 60 บาท',
    promotion_condition_en: 'Please add the same product to get the promotion',
    promotion_label_en: 'Buy 2 for 60 Baht',
  };
  return body;
}

function buildSomeProductPromotionBody() {
  const body = buildPromotionBody([product_id_1, product_id_2, product_id_3]);
  body.promotion_description = 'เมื่อซื้อมาม่า รสต้มยำกุ้ง';
  body.badge = [{ badge_id: MULTI_PRODUCT_BADGE_ID }];
  body.value[0].bill_discount = 8;
  body.promotion_metadata = {
    promotion_condition_th: 'กรุณาเพิ่มสินค้าเดียวกันเพื่อรับโปรโมชั่น',
    promotion_label_th: 'ซื้อ 2 ชิ้น 20 บาท',
    promotion_description_en: 'Buy 2 for 20 Baht',
    promotion_description_th: 'ซื้อ 2 ชิ้น 20 บาท',
    promotion_condition_en: 'Please add the same product to get the promotion',
    promotion_label_en: 'Buy 2 for 20 Baht',
  };
  return body;
}

function buildDuplicateProductPromotionBody() {
  const body = buildPromotionBody([product_id_1]);
  body.promotion_description = 'เมื่อซื้อกล้วยหอมทองแพ็คคู่';
  body.badge = [{ badge_id: MULTI_PRODUCT_BADGE_ID }];
  body.value[0].bill_discount = 4;
  body.promotion_metadata = {
    promotion_condition_th: 'กรุณาเพิ่มสินค้าเดียวกันเพื่อรับโปรโมชั่น',
    promotion_label_th: 'ซื้อ 2 ชิ้น 10 บาท',
    promotion_description_en: 'Buy 2 for 10 Baht',
    promotion_description_th: 'ซื้อ 2 ชิ้น 10 บาท',
    promotion_condition_en: 'Please add the same product to get the promotion',
    promotion_label_en: 'Buy 2 for 10 Baht',
  };
  return body;
}

function buildTotalBillPromotionBody() {
  const body = buildPromotionBody([TC21_TOTAL_PRODUCT_ID]);
  body.promotion_name = 'ซื้อครบ 100 บาท ลดไปเลย 10 บาท';
  body.promotion_description = 'เมื่อซื้อสินค้าครบ 100 บาท ได้รับส่วนลด 10 บาท';
  body.badge = [{ badge_id: MULTI_PRODUCT_BADGE_ID }];
  body.promotion_template = 'TOTAL_BILL_GET_DISCOUNT';
  body.condition[0].condition_item_qty = 1;
  body.condition[0].condition_total_bill_price = 100;
  body.value[0].bill_discount = 10;
  body.promotion_metadata = {
    promotion_condition_th: 'กรุณาซื้อสินค้าให้ครบ 100 บาท เพื่อรับโปรโมชั่น',
    promotion_label_th: 'ซื้อครบ 100 บาท ลด 10 บาท',
    promotion_description_en: 'Buy 100 for discount 10 Baht',
    promotion_description_th: 'ซื้อครบ 100 บาท ลด 10 บาท',
    promotion_condition_en: 'Please purchase minimum 100 Bath for get the promotion',
    promotion_label_en: 'Buy 100 for discount 10 Baht',
  };
  return body;
}

function buildBuyXStampPromotionBody() {
  const body = buildPromotionBody([TC21_BUY_X_PRODUCT_ID]);
  body.promotion_description = 'เมื่อซื้ออมีร่า 1 ถุง ได้รับแสตมป์ 5 ดวง';
  body.badge = [{ badge_id: MULTI_PRODUCT_BADGE_ID }];
  body.promotion_template = 'BUY_X_GET_STAMP';
  body.condition[0].condition_item_qty = 1;
  body.value[0].bill_discount = 0;
  body.value[0].stamp_earn = 5;
  body.promotion_metadata = {
    promotion_condition_th: 'สามารถรับแสตมป์ 5 ดวง เมื่อซื้อสิ้นค้าเพียง 1 ชิ้น',
    promotion_label_th: 'ซื้อ 1 ชิ้น รับแสตมป์ 5 ดวง',
    promotion_description_en: 'Buy 1 for 5 Stamps',
    promotion_description_th: 'ซื้อ 1 ชิ้น รับแสตมป์ 5 ดวง',
    promotion_condition_en: 'Get 5 stamps when purchase just only 1 item.',
    promotion_label_en: 'Buy 1 for 5 Stamps',
  };
  return body;
}

function buildUpdateBody(promotionId) {
  const body = buildPromotionBody();
  return {
    ...body,
    promotion_id: promotionId,
    condition: [{ ...body.condition[0], condition_item_list: [product_id_1] }],
  };
}

module.exports = {
  SELLER_ID,
  product_id_1,
  product_id_2,
  product_id_3,
  product_id_4,
  product_id_5,
  product_id_6,
  TC19_UNRELATED_PRODUCT_ID,
  TC21_TOTAL_PRODUCT_ID,
  TC21_BUY_X_PRODUCT_ID,
  BADGE_ID,
  MULTI_PRODUCT_BADGE_ID,
  EXCLUDED_STORE_PRODUCT_ID,
  EXCLUDE_STORE_ID,
  ELIGIBILITY_PRODUCT_ID,
  UNMATCHED_PROMOTION_PRODUCT_ID,
  START_DATE,
  END_DATE,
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
};
