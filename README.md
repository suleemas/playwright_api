# Automate Core API Tests

โปรเจกต์นี้เป็นชุดทดสอบ API อัตโนมัติด้วย Playwright สำหรับ 4 บริการ:

- **SSO**: ขอ access token และตรวจ user-information API ทั้งกรณีสำเร็จและ error
- **USO**: ตรวจ text search และ product-id search
- **Promotion**: ตรวจ create/reserve/update และ `query_products_badge` ตาม Postman collection
- **CompanyStore**: ตรวจ product properties, store operations, inventory quantity, `get_stores`
  และการ sync stock

รองรับ environment `dev` และ `uat` และมี Jenkins Pipeline สำหรับเลือก SSO/USO
และ Dev/UAT ก่อนสั่งรัน

## โครงสร้างปัจจุบัน

```text
Automate_Core/
├── commons/
│   ├── promotion/
│   │   ├── promotion-service-client.js
│   │   ├── postman-flow-helpers.js
│   │   ├── promotion-flow-assertions.js
│   │   ├── query-products-badge-helpers.js
│   │   └── query-products-badge-assertions.js
│   ├── sso/
│   │   ├── api-client/
│   │   │   ├── authorization-service-api.js
│   │   │   ├── create-client.js
│   │   │   ├── get-client.js
│   │   │   ├── json-http.js
│   │   │   ├── login.js
│   │   │   ├── logout.js
│   │   │   ├── register.js
│   │   │   ├── realm-url.js
│   │   │   └── user-info.js
│   │   ├── assertions/
│   │   │   ├── create-client.js
│   │   │   ├── get-client.js
│   │   │   ├── login.js
│   │   │   ├── logout.js
│   │   │   ├── register.js
│   │   │   ├── shared-response-assertions.js
│   │   │   └── user-info.js
│   │   └── sso-test-helpers.js
│   └── uso/
│       ├── api-client.js
│       └── assertions.js
├── dataset/
│   ├── promotion/
│   │   ├── postman-request-data.json
│   │   └── query-products-badge-data.json
│   ├── sso/
│   │   ├── sso-authentication-data.js
│   │   └── sso-test-data.js
│   └── uso/uso-data.js
├── endpoints/
│   ├── promotion/promotion-service-endpoints.js
│   ├── sso/sso-service-endpoints.js
│   └── uso/endpoints.js
├── report/
│   ├── error-helpers.js
│   ├── expect-report.js
│   ├── custom-reporter.js
│   ├── report-links-reporter.js
│   └── report-run-id.js
├── testcases/
│   ├── promotion/
│   │   ├── reserve_promo.spec.js
│   │   └── query_products_badge.spec.js
│   ├── sso/
│   │   ├── create-client.spec.js
│   │   ├── get-client.spec.js
│   │   ├── login.spec.js
│   │   ├── logout.spec.js
│   │   ├── register.spec.js
│   │   └── user-info.spec.js
│   └── uso/
│       ├── uso-search.spec.js
│       └── uso-search_id.spec.js
├── docs/
│   ├── JENKINS.md
│   └── SSO.md
├── Jenkinsfile
├── playwright.config.js
└── package.json
```

## Flow การทดสอบ

### SSO

`env` เลือก Dev/UAT และ `PARTNERS_REALM` เลือก realm โดย default เป็น `partners`.
SSO แยก API clients, assertions, endpoints, datasets และ testcases ตาม flow:

- `user-info.spec.js`: ขอ token และตรวจ user-info ทั้ง success/error
- `create-client.spec.js`: สร้าง public/confidential clients และตรวจ metadata
- `get-client.spec.js`: ทำ Postman Get Client flow 10 cases ครอบคลุม route,
  metadata, client-not-found และการปฏิเสธ token/สิทธิ์
- `login.spec.js` และ `logout.spec.js`: ตรวจ grants และการ logout
- `register.spec.js`: สมัครผู้ใช้และตรวจ login/user-info ต่อเนื่อง

แต่ละ `.spec.js` มีชื่อ test case และลำดับการทดสอบให้อ่านได้โดยตรง.
API clients ใช้ `json-http.js` สำหรับ JSON requests และ `realm-url.js` สำหรับ URL
ที่มี realm; `test-setup.js` รวม setup ส่วน `test-tags.js` จัดการ tag filtering.

ดูรายละเอียดหน้าที่ของแต่ละโฟลเดอร์, endpoint, API client, assertion และ test spec ได้ที่
[เอกสาร SSO](./docs/SSO.md)

Get Client ใช้ Authentication direct URL
`http://core-authentication-api.${env}-ngw.amaze-x.com`, Kong URL
`https://${env}-partner-api.amaze-x.com/authentication` และ Authorization Service URL
`http://core-authorization-api.${env}-ngw.amaze-x.com`. Header `X-Actor` ใช้ค่า
`Test` เป็นค่าเริ่มต้น และ override ได้ด้วย `CORE_AUTHORIZATION_ACTOR_DEV/UAT` หรือ
`CORE_AUTHORIZATION_ACTOR`. Setup สร้าง client,
user, authorization records/grants และ policy; teardown ลบ endpoint แล้ว sync policy
แต่ไม่ได้ลบข้อมูล client/user/grants ที่สร้างไว้ จึงควรรันเฉพาะ QA environment ที่อนุญาต
ให้มี side effects เหล่านี้.

### USO

1. `endpoints/uso/endpoints.js` สร้าง URL จากค่า `env`
2. `uso-search.spec.js` ทดสอบ text search แบบ keyword ถูกต้องและไม่มี keyword
3. `uso-search_id.spec.js` ทดสอบ product ID ที่ไม่ถูกต้องและถูกต้อง

USO มี 4 tests รวมอยู่ใน 2 spec files

### Promotion

`dataset/promotion/postman-request-data.json` เก็บ request bodies จาก Postman และ
`reserve_promo.spec.js` รัน lifecycle ตามลำดับ create 3 รายการ, reserve ทุกกรณี,
แล้ว update promotion ให้ inactive ทั้ง 14 templates โดยตั้งชื่อ test case เป็น
`TC_01`–`TC_14` ตามลำดับ template และตรวจ response ตาม Postman
รวม 69 reserve scenarios และทำ Post-Step ต่อแม้ request ก่อนหน้าล้มเหมือน Collection
หาก Create ล้ม ระบบยังส่ง Update ด้วย ID ที่สร้างไว้ก่อน request ซึ่งอาจทำให้ Update ล้มตาม

Reserve ใช้ Core Promotion API เดิมตาม `env`: Dev คือ
`http://core-promotion-api.dev-ngw.lotussphoenix.com` และ UAT คือ
`http://core-promotion-api.uat-ngw.lotussphoenix.com`
ส่วน Create/Update ใช้ HPC Proxy ตาม `env`: Dev คือ
`http://dev-hpc-proxy.lotussphoenix.com/hpc-proxy` และ UAT คือ
`http://uat-hpc-proxy.lotussphoenix.com/hpc-proxy`
เลือก environment ด้วย `env`; override Reserve URL ได้ด้วย `CORE_PROMOTION_SERVICE`
หรือ `CORE_PROMOTION_SERVICE_DEV` / `CORE_PROMOTION_SERVICE_UAT`
และ override Create/Update base URL ได้ด้วย `CORE_PROMOTION_HPC_PROXY`
หรือ `CORE_PROMOTION_HPC_PROXY_DEV` / `CORE_PROMOTION_HPC_PROXY_UAT`

```bash
env=dev npm run test:playwright:promotion
env=uat npm run test:playwright:promotion
```

ตัวแปร Collection `scenario` และ `qa_hpc_coupon_1`–`qa_hpc_coupon_3`
ส่งผ่าน environment variables ชื่อเดียวกันได้ โดยไม่กำหนดค่าเท่ากับปล่อยตัวแปรว่างใน Postman:

```bash
scenario=with_coupon qa_hpc_coupon_3=XGETYMULTIPRO env=uat npm run test:playwright:promotion
```

ทุก run จะสร้าง promotion ใหม่และมี side effect โดย Post-Step จะปิด promotion
ตาม Collection ควรรันเฉพาะ environment ทดสอบที่ได้รับอนุญาต

`query_products_badge.spec.js` มี 21 cases ตาม `promotion_qury.json`: TC01–TC11
ตรวจ request validation, TC12 ตรวจ seller อื่น และ TC13–TC21 ทำ Create → get
promotion detail → query → Update โดย Create/Update ผ่าน HPC Proxy และ get detail/query
ใช้ Core Promotion API ตาม `env`; รอ 1500ms หลัง Create ก่อน get detail. ต่อ path
`/hpc-proxy` ให้ HPC Proxy โดยตรง จึงไม่ใช้ตัวแปร `hpc_HPCProxyPort`. TC21 สร้างและปิด
promotion 2 รายการ. Test นี้มี side effects และควรรันเฉพาะ QA environment ที่ได้รับอนุญาต:

```bash
env=uat npm run test:playwright:promotion-query-badge
```

### CompanyStore

CompanyStore แยก flow ของ `get_product_property`, `get_product_detail`, `get_store_product_id`,
`get_store_product_code`, `update_product_property`,
`register_store_batch`, `merge_store_batch`, `increase_qty` และ `decrease_qty`
เป็นคนละ spec โดย Update product มี 8 cases, register store batch มี 1 case,
merge store มี 5 cases, increase quantity มี 8 cases และ decrease quantity มี
9 cases ที่รัน automate ได้, `get_stores` มี 21 cases และ `update_store` มี 8 cases
ตาม Postman collection; `get_product_detail` มี 7 cases
และ `get_store_product_id` มี 5 cases
และ `get_store_product_code` มี 5 cases
ส่วน `check_stock` มี Seller 2 จำนวน 1 case, Seller 3 จำนวน 1 case,
Seller 4 จำนวน 1 case และ Seller 5 จำนวน 11 scenarios
โดยชุด Seller 2/3 เลือกเฉพาะ async=0
flow ที่แก้ข้อมูลจะตรวจผลต่อ
ผ่าน API อ่านข้อมูล

API ของ CompanyStore ทั่วไปเลือก domain suffix ด้วย `COMPANY_STORE_HOST`; ค่า `env`
จะถูกแทนใน URL:

```bash
# http://core-company-api.dev-ngw.lotussphoenix.com
env=dev COMPANY_STORE_HOST=lotus npm run test:playwright:company

# http://core-company-api.dev-ngw.amaze-x.com
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company
```

URL จะใช้รูปแบบ `http://core-company-api.${env}-ngw.<host-domain>`
เช่น `env=dev` จะได้ URL ตามตัวอย่างด้านบน ส่วน `check_stock` กำหนด host
ตาม seller ในแต่ละ spec โดยตรง: Seller 2/3 ใช้ Lotus และ Seller 4/5 ใช้ Amaze
แม้กำหนด `COMPANY_STORE_HOST` เป็นค่าอื่น

## การติดตั้งและรัน Test

```bash
npm ci

# รันทุก test ที่ Playwright พบ
npx playwright test

# รันเฉพาะ SSO
env=dev npm run test:playwright:sso
env=uat npm run test:playwright:sso

# รันเฉพาะ USO
env=dev npm run test:playwright:uso
env=uat npm run test:playwright:uso

# รัน CompanyStore
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company

# Seller 2 และ 3 ใช้ Lotus โดย spec กำหนด host ให้อัตโนมัติ
env=dev COMPANY_STORE_HOST=lotus npm run test:playwright:company-check-stock-seller-2
env=dev COMPANY_STORE_HOST=lotus npm run test:playwright:company-check-stock-seller-3

# รันเฉพาะ update_product_property
env=dev COMPANY_STORE_HOST=amaze npx playwright test testcases/company/company-update-product-property.spec.js

# รันเฉพาะ merge_store_batch
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company-store

# รันเฉพาะ register_store_batch
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company-register-store-batch

# รันเฉพาะ increase_qty
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company-increase-qty

# รันเฉพาะ decrease_qty
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company-decrease-qty

# Seller 4 ใช้ Amaze ตาม Postman
# การทดสอบนี้ sync กับ Makro และไม่มี cleanup
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company-check-stock

# หรือใช้ชื่อคำสั่งที่ระบุ seller ชัดเจน
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company-check-stock-seller-4

# รัน check_stock สำหรับ Seller_id = 5 ตาม Postman collection
# มีการ refresh ข้อมูล 1688 และมี scenario ที่ register store_id 28073
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company-check-stock-seller-5

# รันเฉพาะ get_stores
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company-get-stores

# รันเฉพาะ get_store_product_id
env=dev COMPANY_STORE_HOST=lotus npm run test:playwright:company-get-store-product-id

# รันเฉพาะ get_store_product_code
env=dev COMPANY_STORE_HOST=lotus npm run test:playwright:company-get-store-product-code

# รันเฉพาะ get_product_detail
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company-get-product-detail

# รันเฉพาะ update_store
env=dev COMPANY_STORE_HOST=amaze npm run test:playwright:company-update-store

```

`get_stores` ใช้ seller ID `93` ตาม collection และเลือก store ID จาก response
สำหรับกรณีที่ต้องใช้ store ที่ถูกต้อง ส่วน TC_13 ที่ลงทะเบียน store ใหม่ไม่รวมไว้
เพราะจะสร้างข้อมูลถาวรและไม่มีขั้นตอน cleanup

`update_store` มี TC_04 ที่แก้ไข store จริงโดยไม่มี cleanup ตาม collection
ควรรันเฉพาะกับ environment และข้อมูลทดสอบที่ยอมรับการเปลี่ยนแปลงถาวรได้

`get_product_detail` เตรียมข้อมูลด้วย `add_products_store` และ `update_product_property`
โดยใช้ `product_id` 5 หลัก ข้อมูลที่เตรียมไว้ไม่มีขั้นตอน cleanup

`check_stock` ใช้ seller ID `94`, เพิ่ม product ตาม collection แล้วเรียก
`check_stock?async=0` เพื่อ sync กับ Makro ก่อนตรวจข้อมูลที่อ่านกลับมา
การเพิ่ม product ไม่มี cleanup และการ sync เป็น side effect; ควรรันเฉพาะกับ QA
environment ที่อนุญาตให้เปลี่ยนข้อมูลได้

`check_stock` สำหรับ Seller 2 และ Seller 3 รันเฉพาะกรณี async=0; spec แยก host
เป็น Lotus และ Amaze ตาม test case ก่อน `get_stores` จะเรียก `register_store`
ทั้งสอง host โดยไม่ตรวจ response: Seller 2 ลงทะเบียน store ID `4403`; Seller 3
ลงทะเบียน store ID `11` ก่อน lookup store แรก และ store ID `639` ก่อน lookup store ที่สอง
การลงทะเบียน store, เพิ่ม product และ sync stock ไม่มี cleanup

`check_stock` สำหรับ Seller_id = 4/5 ใช้ Amaze ตาม seller โดยไม่ขึ้นกับ
`COMPANY_STORE_HOST` ส่วน Seller 5 ทำตาม 11 scenarios ใน Postman โดย refresh
inventory จาก 1688 ก่อนเลือก store, เพิ่ม products, อ่าน snapshot ก่อน sync,
เรียก `check_stock?async=0` และตรวจข้อมูลหลัง sync จาก `get_store_products`
หนึ่ง scenario เรียก `register_store` สำหรับ store ID `28073` และไม่มี cleanup
การ refresh inventory, ลงทะเบียน store และการ sync เป็น side effect
ควรรันเฉพาะกับ QA environment ที่อนุญาตให้เปลี่ยนข้อมูลได้
endpoint refresh ของ 1688 เป็น URL `dev` แบบระบุไว้ใน Postman collection
จึงยังชี้ไปที่ dev แม้กำหนด `env=uat`

`tag=smoke` หรือ `tag=regression` ใช้กรอง SSO และ USO text-search ได้:

```bash
env=dev tag=smoke npx playwright test testcases/sso
env=uat tag=regression npx playwright test testcases/uso/uso-search.spec.js
```

หมายเหตุ: `uso-search_id.spec.js` ยังไม่มี `taggedTest` จึงรันเสมอเมื่อรัน USO
folder แม้จะกำหนด `tag`

## Playwright Configuration

`playwright.config.js` กำหนดให้ค้นหาเฉพาะ `testcases/**/*.spec.js` ใช้ timeout
30 วินาที และ `workers: 1` เพื่อให้ output เรียงตามไฟล์

reporter ปกติคือ custom reporter และ `list` reporter เมื่อ Jenkins ส่ง `CI=true`
จะเพิ่ม JUnit reporter และสร้างไฟล์ที่ `test-results/{suite}-{env}/junit.xml`

หลังรัน test เสร็จ custom reporter สร้าง standalone HTML สรุปผลทั้ง run ที่
`test-results/{runId}/test-run-report-{ENV}-{DD-MM-YYYY-HH-mm-ss-SSS}-{PID}.html`
และคัดลอกไปที่ `playwright-report/{runId}/`. ชื่อไฟล์มี environment, วัน-เดือน-ปี,
เวลา และ process ID เพื่อไม่ให้รายงานแต่ละรอบเขียนทับกัน เช่น
`test-run-report-UAT-16-11-2026-10-30-28-173-63749.html`.
ไฟล์ Playwright HTML ใช้ชื่อ
`playwright-report-{ENV}-{DD-MM-YYYY-HH-mm-ss-SSS}-{PID}.html` ใน
`playwright-report/{runId}/playwright-html/`; รายงานระบุ environment ในหน้า HTML ด้วย และประกอบด้วย
สรุป Pass/Fail, กลุ่ม test, สาเหตุที่ fail และรายละเอียด steps/assertions
กรณี runtime error จะแสดงชนิด error, ข้อความ, ตำแหน่งไฟล์/บรรทัด และ stack trace
แยกจากกรณี assertion ไม่ผ่าน
หน้า `playwright-report/{runId}/index.html` เป็น entry point ไปยังรายงานรอบล่าสุด;
ไฟล์ `index-{ENV}-{DD-MM-YYYY-HH-mm-ss-SSS}-{PID}.html` เก็บหน้า index แยกตามรอบ

## Jenkins Pipeline

Pipeline แสดง stage เป็นลำดับดังนี้:

```text
Prepare
 == SSO ==
  ├── == SSO-Dev ==
  └── == SSO-UAT ==
 == USO ==
  ├── == USO-Dev ==
  └── == USO-UAT ==
```

- `Prepare` ล้าง Jenkins workspace, checkout repository และรัน `npm ci`
- `pollSCM('H/2 * * * *')` ตรวจ commit ใหม่บน SCM ทุกประมาณ 2 นาที
- การ trigger จาก SCM จะเลือก checkbox ทั้ง 4 ค่าเป็น `true` ตาม default
- **Build with Parameters** สามารถติ๊ก `RUN_SSO_DEV`, `RUN_SSO_UAT`,
  `RUN_USO_DEV` และ `RUN_USO_UAT` เพื่อเลือก stage ที่ต้องการ
- stage ทำงานแบบต่อเนื่อง หาก stage ก่อนหน้าล้ม Jenkins จะ skip stage ที่เหลือของ build
- Jenkins เก็บ test artifacts และอ่าน JUnit XML ใน `post { always { ... } }`

ขั้นตอนตั้งค่า Jenkins อยู่ที่ [docs/JENKINS.md](docs/JENKINS.md)

## ข้อควรระวัง

ไฟล์ SSO dataset ปัจจุบันมีข้อมูลสำหรับเรียก API และ SSO API client ส่ง Bearer token
ไปยัง user-info endpoint จึงไม่ควรพิมพ์ response, token หรือ credential ออกใน console
log และไม่ควรคัดลอกข้อมูลลับไปไว้ในเอกสารหรือ Jenkins build log
