// Central place to configure the product_id values these tests call the
// endpoint with. Fill in real, currently-valid product IDs from the target
// environment's catalog/vector DB if the defaults below stop matching what
// the live data actually contains (per the AZP-20599 QA sheet, at the time
// it was written: 1006 had an existing vector, and
// 152772459999999999 did not).
//
// >>> ใส่ product_id ที่ยืนยันแล้วว่ามี vector อยู่จริงตรงนี้ <<<
// แก้เลขด้านล่างตรง ๆ ได้เลย (หรือจะ export ตัวแปร WITH_VECTOR_PRODUCT_ID
// ก่อนรัน test ก็ได้ เช่น: WITH_VECTOR_PRODUCT_ID=12345 npx playwright test ...)
const WITH_VECTOR_PRODUCT_ID = process.env.WITH_VECTOR_PRODUCT_ID
  ? Number(process.env.WITH_VECTOR_PRODUCT_ID)
  : 260585; // <-- แก้เลขนี้เป็น product_id ที่มี vector จริงในสภาพแวดล้อมปัจจุบัน

// >>> ใส่ product_id ที่ยืนยันแล้วว่า "ไม่มี" vector ตรงนี้ <<<
const WITHOUT_VECTOR_PRODUCT_ID = process.env.WITHOUT_VECTOR_PRODUCT_ID
  ? Number(process.env.WITHOUT_VECTOR_PRODUCT_ID)
  : 152772459999999999; // <-- แก้เลขนี้เป็น product_id ที่ไม่มี vector จริง

// >>> ใช้เฉพาะ TC_65 (2026-10-30, per explicit instruction) <<<
// product_id ตัวนี้ถูกใช้แทน WITH_VECTOR เฉพาะใน TC_65 เท่านั้น เพื่อหา
// vector-neighbor ที่มี product_group_ids รวมค่า 2 อยู่จริง -- ยังไม่ได้
// ยืนยันจาก CSV ว่า neighbor ของ 300014 มี group=2 จริงหรือไม่ จนกว่าจะรัน
// จริงแล้วเช็คผลอีกครั้ง
const WITH_VECTOR_GROUP_2_PRODUCT_ID = process.env.WITH_VECTOR_GROUP_2_PRODUCT_ID
  ? Number(process.env.WITH_VECTOR_GROUP_2_PRODUCT_ID)
  : 300014;

const PRODUCT_IDS = {
  // A product_id that has an existing vector in the vector DB -- search
  // should be driven by that vector, ignoring any name/description supplied.
  WITH_VECTOR: WITH_VECTOR_PRODUCT_ID,

  // Used ONLY by TC_65 (search-product-id-product-type-group.spec.js) --
  // an attempt to find a product_id whose vector-neighbor result set
  // actually contains a product_group_ids=2 match, since WITH_VECTOR's own
  // neighborhood never did (confirmed empty across every recorded CSV run).
  WITH_VECTOR_GROUP_2: WITH_VECTOR_GROUP_2_PRODUCT_ID,

  // A product_id with NO vector on record -- search should fall back to a
  // keyword search on name/description, or 400 if neither is supplied.
  WITHOUT_VECTOR: WITHOUT_VECTOR_PRODUCT_ID,

  // Invalid path-param shapes, all expected to be rejected with 400.
  INVALID_ZERO: 0,
  INVALID_NEGATIVE: -5,
  INVALID_NON_NUMERIC: 'abc',
  INVALID_ABOVE_MAX_UINT64: '99999999999999999999',

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below ---
  // product_id is parsed as uint64 but accepts a decimal suffix as long as
  // every digit after the point is 0 -- '123.0' / '123.00' resolve to the
  // exact same ID as '123'. A non-zero remainder, or exponent notation, is
  // rejected regardless of the numeric value it would represent.

  // Same underlying ID as WITH_VECTOR, re-expressed with a zero-only decimal
  // suffix -- should behave identically to WITH_VECTOR (HTTP 200).
  VALID_DECIMAL_ZERO_SUFFIX: `${WITH_VECTOR_PRODUCT_ID}.0`,
  VALID_DECIMAL_DOUBLE_ZERO_SUFFIX: `${WITH_VECTOR_PRODUCT_ID}.00`,

  // Has a non-zero remainder -- rejected (400) before any vector lookup, so
  // it doesn't matter whether the integer part resolves to a real product.
  INVALID_DECIMAL_REMAINDER: `${WITH_VECTOR_PRODUCT_ID}.23`,

  // Exponent notation -- rejected (400) as a format error even though 1e5
  // mathematically equals 100000.
  INVALID_EXPONENT_FORMAT: '1e5',
};

module.exports = { PRODUCT_IDS };
