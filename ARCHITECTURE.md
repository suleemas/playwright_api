# Automate Core Architecture

เอกสารนี้อธิบาย flow ที่มีอยู่จริงใน source code ปัจจุบันของ SSO, USO, Promotion,
CompanyStore และ Jenkins Pipeline

## Component Map

```mermaid
flowchart LR
    Config["playwright.config.js"] --> Tests["testcases/**/*.spec.js"]
    Reporter["report/custom-reporter.js"] --> Config
    ReportLinks["report/report-links-reporter.js"] --> Config

    SSOTests["testcases/sso/*.spec.js"] --> SSOClient["commons/sso/api-client/<endpoint>.js"]
    SSOTests --> SSOAssertions["commons/sso/assertions/<endpoint>.js"]
    SSOTests --> SSOTestHelpers["commons/sso/sso-test-helpers.js"]
    SSOTests --> SSOData["dataset/sso/sso-test-data.js"]
    SSOClient --> SSOEndpoints["endpoints/sso/sso-service-endpoints.js"]
    SSOClient --> SSOAuthData["dataset/sso/sso-authentication-data.js"]
    SSOClient --> SSOHttp["commons/sso/api-client/json-http.js"]
    SSOClient --> SSOUrl["commons/sso/api-client/realm-url.js"]
    SSOTestHelpers --> SSOClient
    SSOTestHelpers --> SSOAssertions
    SSOGetClient["testcases/sso/get-client.spec.js"] --> SSOGetClientApi["commons/sso/api-client/get-client.js"]
    SSOGetClient --> SSOAuthorization["commons/sso/api-client/authorization-service-api.js"]
    SSOAuthorization --> SSOEndpoints
    USOSearchTests["testcases/uso/uso-search.spec.js"] --> USOClient["commons/uso/api-client.js"]
    USOSearchTests --> USOAssertions["commons/uso/assertions.js"]
    USOClient --> USOEndpoints["endpoints/uso/endpoints.js"]
    USOIdTests["testcases/uso/uso-search_id.spec.js"] --> USOEndpoints

    PromotionTests["testcases/promotion/reserve_promo.spec.js"] --> PromotionClient["commons/promotion/promotion-service-client.js"]
    PromotionTests --> PromotionAssertions["commons/promotion/promotion-flow-assertions.js"]
    PromotionTests --> PromotionHelpers["commons/promotion/postman-flow-helpers.js"]
    PromotionTests --> PromotionData["dataset/promotion/postman-request-data.json"]
    QueryProductsBadgeTests["testcases/promotion/query_products_badge.spec.js"] --> PromotionClient
    QueryProductsBadgeTests --> QueryProductsBadgeAssertions["commons/promotion/query-products-badge-assertions.js"]
    QueryProductsBadgeTests --> QueryProductsBadgeHelpers["commons/promotion/query-products-badge-helpers.js"]
    QueryProductsBadgeTests --> QueryProductsBadgeData["dataset/promotion/query-products-badge-data.json"]
    PromotionClient --> PromotionEndpoints["endpoints/promotion/promotion-service-endpoints.js"]
    PromotionClient --> PromotionHelpers

    CompanyTests["testcases/company/company-get-product-property.spec.js"] --> CompanyClient["commons/company/api-client.js"]
    CompanyTests --> CompanyAssertions["commons/company/assertions.js"]
    CompanyTests --> CompanyData["dataset/company/company-data.js"]
    StoreTests["testcases/company/company-merge-store-batch.spec.js"] --> CompanyClient
    StoreTests --> StoreAssertions["commons/company/store-assertions.js"]
    StoreTests --> StoreData["dataset/company/company-store-data.js"]
    RegisterStoreBatchTests["testcases/company/company-register-store-batch.spec.js"] --> CompanyClient
    RegisterStoreBatchTests --> RegisterStoreBatchAssertions["commons/company/register-store-batch-assertions.js"]
    RegisterStoreBatchTests --> RegisterStoreBatchData["dataset/company/company-register-store-batch-data.js"]
    IncreaseQtyTests["testcases/company/company-increase-qty.spec.js"] --> CompanyClient
    IncreaseQtyTests --> InventoryAssertions["commons/company/inventory-assertions.js"]
    IncreaseQtyTests --> InventoryData["dataset/company/company-increase-qty-data.js"]
    DecreaseQtyTests["testcases/company/company-decrease-qty.spec.js"] --> CompanyClient
    DecreaseQtyTests --> DecreaseQtyAssertions["commons/company/decrease-qty-assertions.js"]
    DecreaseQtyTests --> DecreaseQtyData["dataset/company/company-decrease-qty-data.js"]
    CheckStockTests["testcases/company/company-check-stock-seller-4.spec.js"] --> CompanyClient
    CheckStockTests --> CheckStockAssertions["commons/company/check-stock-assertions.js"]
    CheckStockTests --> CheckStockData["dataset/company/company-check-stock-data.js"]
    CheckStockSeller5Tests["testcases/company/company-check-stock-seller-5.spec.js"] --> CompanyClient
    CheckStockSeller5Tests --> CheckStockSeller5Assertions["commons/company/check-stock-seller-5-assertions.js"]
    CheckStockSeller5Tests --> CheckStockSeller5Data["dataset/company/company-check-stock-seller-5-data.js"]
    CheckStockSeller2Tests["testcases/company/company-check-stock-seller-2.spec.js"] --> CompanyClient
    CheckStockSeller2Tests --> LotusCheckStockAssertions["commons/company/check-stock-lotus-assertions.js"]
    CheckStockSeller2Tests --> LotusCheckStockData["dataset/company/company-check-stock-lotus-data.js"]
    CheckStockSeller3Tests["testcases/company/company-check-stock-seller-3.spec.js"] --> CompanyClient
    CheckStockSeller3Tests --> LotusCheckStockAssertions
    CheckStockSeller3Tests --> LotusCheckStockData
    GetStoresTests["testcases/company/company-get-stores.spec.js"] --> CompanyClient
    GetStoresTests --> GetStoresAssertions["commons/company/get-stores-assertions.js"]
    GetStoresTests --> GetStoresData["dataset/company/company-get-stores-data.js"]
    GetStoreProductCodeTests["testcases/company/company-get-store-product-code.spec.js"] --> CompanyClient
    GetStoreProductCodeTests --> GetStoreProductCodeAssertions["commons/company/get-store-product-code-assertions.js"]
    GetStoreProductCodeTests --> GetStoreProductCodeData["dataset/company/company-get-store-product-code-data.js"]
    GetStoreProductIdTests["testcases/company/company-get-store-product-id.spec.js"] --> CompanyClient
    GetStoreProductIdTests --> GetStoreProductIdAssertions["commons/company/get-store-product-id-assertions.js"]
    GetStoreProductIdTests --> GetStoreProductIdData["dataset/company/company-get-store-product-id-data.js"]
    GetProductDetailTests["testcases/company/company-get-product-detail.spec.js"] --> CompanyClient
    GetProductDetailTests --> GetProductDetailAssertions["commons/company/get-product-detail-assertions.js"]
    GetProductDetailTests --> GetProductDetailData["dataset/company/company-get-product-detail-data.js"]
    UpdateStoreTests["testcases/company/company-update-store.spec.js"] --> CompanyClient
    UpdateStoreTests --> UpdateStoreAssertions["commons/company/update-store-assertions.js"]
    UpdateStoreTests --> UpdateStoreData["dataset/company/company-update-store-data.js"]
    CompanyClient --> CompanyEndpoints["endpoints/company/endpoints.js"]
    CompanyClient --> InventoryAdapter["1688 inventories/refresh"]

    Environment["process.env.env\ndefault: dev"] --> SSOEndpoints
    Environment --> SSOData
    Environment --> USOEndpoints
    Environment --> PromotionEndpoints
    Environment --> CompanyEndpoints
    Tag["process.env.tag"] --> SSOTests
    Tag --> USOSearchTests

    Jenkins["Jenkinsfile"] --> Tests
```

## Runtime Configuration

| Variable | Default | ผู้ใช้ | หน้าที่ |
| --- | --- | --- | --- |
| `env` | `dev` | SSO, USO, Promotion, CompanyStore, Jenkins | เลือก environment สำหรับ endpoint |
| `CORE_PROMOTION_SERVICE[_DEV/_UAT]` | Dev: `http://core-promotion-api.dev-ngw.lotussphoenix.com`; UAT: `http://core-promotion-api.uat-ngw.lotussphoenix.com` | Promotion Reserve, get_promo_detail, query_products_badge | Override base URL ของ Core Promotion API |
| `CORE_PROMOTION_HPC_PROXY[_DEV/_UAT]` | Dev: `http://dev-hpc-proxy.lotussphoenix.com/hpc-proxy`; UAT: `http://uat-hpc-proxy.lotussphoenix.com/hpc-proxy` | Promotion Create/Update | Override HPC Proxy base URL |
| `scenario`, `qa_hpc_coupon_1`–`qa_hpc_coupon_3` | ไม่กำหนด | Promotion | ส่งค่า Postman Collection variables เพื่อเปิด coupon assertions |
| `CORE_AUTHORIZATION_SERVICE[_DEV/_UAT]` | `http://core-authorization-api.${env}-ngw.amaze-x.com` | SSO Get Client | Override base URL ของ Authorization Service |
| `CORE_AUTHORIZATION_ACTOR[_DEV/_UAT]` | `Test` | SSO Get Client | ค่า header `X-Actor`; override ค่าเริ่มต้นได้ |
| `COMPANY_STORE_HOST` | ไม่กำหนด | CompanyStore | เลือก domain suffix: `lotus` หรือ `amaze`; check_stock เลือก host ตาม seller ใน spec |
| `tag` | ไม่กำหนด | SSO, USO text-search | รันเฉพาะ test ที่มี `smoke` หรือ `regression` |
| `CI` | ไม่กำหนด | Jenkins | เพิ่ม JUnit reporter เมื่อค่าเป็น `true` |
| `TEST_SUITE` | `playwright` | Jenkins | ตั้งชื่อไฟล์ JUnit report |

`uso-search_id.spec.js` ไม่อ่าน `tag` จึงไม่ถูก filter ตาม tag ในสถานะปัจจุบัน

## Promotion Flow

Promotion data-driven flow ใช้ requests ใน
`dataset/promotion/postman-request-data.json` และ Playwright API client เพื่อเรียก
`create_promo`, `reserve_promo/check` และ `update_promo` ตาม Postman สำหรับ 14 templates.
ตั้งชื่อแต่ละ flow เป็น `TC_01`–`TC_14` ตามลำดับ template; แต่ละ flow สร้าง 3 promotions,
ตรวจ reserve scenarios ทั้งหมด (69 scenarios รวม),
แล้วรัน Post-Step update ทั้งหมดตาม Collection แม้ request ก่อนหน้าล้ม
Assertions คำนวณ usage ตาม condition, cap, template และ rewards รวมถึง coupon,
empty-promotion และ final-price checks ตามสคริปต์ Postman

Base URL เริ่มต้นของ Dev คือ `http://core-promotion-api.dev-ngw.lotussphoenix.com`
และ UAT คือ `http://core-promotion-api.uat-ngw.lotussphoenix.com`;
URL นี้ใช้กับ Reserve, get_promo_detail และ query_products_badge; Create/Update ใช้
`http://${env}-hpc-proxy.lotussphoenix.com/hpc-proxy` และ override ได้ด้วย
`CORE_PROMOTION_HPC_PROXY` หรือ `CORE_PROMOTION_HPC_PROXY_DEV` /
`CORE_PROMOTION_HPC_PROXY_UAT`.
การรันจะสร้าง promotions ใหม่และมี side effects; ใช้เฉพาะ QA environment ที่อนุญาต

`query_products_badge.spec.js` รัน 21 Postman cases (TC01–TC21). TC01–TC11 ตรวจ
validation, TC12 ตรวจ seller ที่ไม่ใช่ 92/93, TC13–TC20 ทำ Create → get detail →
query → Update และ TC21 ทำ flow เดียวกันกับ 2 promotions. Create/Update ใช้ HPC Proxy;
get_promo_detail และ query_products_badge ใช้ Core Promotion API.

## SSO Flow

```mermaid
sequenceDiagram
    participant T as SSO spec
    participant C as SSO API client
    participant D as SSO data
    participant E as SSO endpoints
    participant A as SSO API

    T->>C: requestAccessToken(request)
    C->>D: SSO_TOKEN_REQUEST_DATA.tokenRequest
    C->>E: SSO_ENDPOINTS.tokenUrl
    C->>A: POST login form
    A-->>C: token response
    C-->>T: tokenResponse, tokenBody
    T->>T: validate token and save accessToken
    T->>C: requestUserInfo(request, accessToken)
    C->>E: SSO_ENDPOINTS.userInfoUrl
    C->>A: GET user-info with Bearer token
    A-->>C: user-info response
    C-->>T: response, body
    T->>T: validate success or error contract
```

`testcases/sso/user-info.spec.js` ระบุ test cases ไว้ในไฟล์โดยตรง และมี 4 cases:

1. token ถูกต้องและเรียก user-info สำเร็จ
2. token ถูกแปลงเป็นตัวพิมพ์ใหญ่
3. ไม่มี Authorization header
4. token ไม่ถูกต้อง

สอง case แรกอยู่ใน `valid token flow` และได้รับ access token ใหม่จาก `beforeEach`
ส่วนสอง error cases ด้านนอกไม่ได้ขอ token ก่อนเรียก API

ไฟล์ assertions ใน `commons/sso/assertions/<flow>.js` ตรวจ field ที่จำเป็น, type และ value ที่คาดหวัง โดย
ปัจจุบันจะ fail หาก API ส่ง field ที่ไม่อยู่ในรายการ expected fields.

แต่ละ spec เก็บชื่อ test และลำดับ API ที่ทดสอบไว้ในตัว โดย API wrapper และ assertion
แยกตาม operation ใน `commons/sso/api-client/` และ `commons/sso/assertions/`.
ขั้นตอน setup และ test tag ที่ใช้ซ้ำอยู่ใน `commons/sso/sso-test-helpers.js`.
ดูรายการ endpoint และหน้าที่แต่ละ helper/spec ได้ที่ [เอกสาร SSO](./docs/SSO.md)

### SSO Get Client Flow

`testcases/sso/get-client.spec.js` ทำตาม Postman folder
`AZP-23427: [SSO Authen] Get Client API Client_id` จำนวน 10 cases:
TC_01–TC_08, TC_10 และ TC_11. แต่ละ case สร้าง client/user และ Authorization
Service client record, endpoint, grants และ sync policy ก่อนเรียก Get Client.
TC_06 เรียก Authentication direct endpoint; cases อื่นเรียกผ่าน Kong. Header
`X-Actor` ใช้ `Test` เป็นค่าเริ่มต้น และ override ได้ด้วย
`CORE_AUTHORIZATION_ACTOR[_DEV/_UAT]` หรือ `CORE_AUTHORIZATION_ACTOR`. Teardown
ลบ authorization endpoint และ sync policy ตาม Postman แต่ไม่ลบ
client, user, client record หรือ grants ที่สร้างขึ้น.

### SSO Register Flow

`testcases/sso/register.spec.js` แปลง Postman register flow จาก attachment เป็น 13 Playwright cases:

1. valid fields และ unknown fields
2. duplicate roles
3. required/optional field validation
4. realm/password/phone/email validation
5. duplicate username/email
6. login และ user-info verification สำหรับ success cases

API ที่ใช้ใน register flow แยกตามหน้าที่:

```text
register.spec.js -> commons/sso/api-client/register.js
                -> commons/sso/api-client/login.js, user-info.js
                -> commons/sso/assertions/register.js
                -> commons/sso/assertions/login.js, user-info.js
                -> commons/sso/sso-test-helpers.js
                -> dataset/sso/sso-test-data.js
                -> endpoints/sso/sso-service-endpoints.js
```

สามารถกำหนด URL และ realm ด้วย environment variables:

| Variable | Default |
| --- | --- |
| `CORE_AUTHEN_SERVICE` | `http://core-authentication-api.${env}-ngw.amaze-x.com` |
| `CORE_AUTHEN_SERVICE_KONG` | `https://${env}-partner-api.amaze-x.com` |
| `PARTNERS_REALM` | `partners` |

## USO Flow

```mermaid
flowchart TD
    SearchSpec["uso-search.spec.js"] --> SearchClient["searchText(request, body)"]
    SearchData["USO_DATA.searchValid / searchMissingKeyword"] --> SearchClient
    SearchClient --> SearchEndpoint["POST /api/v1/search/text"]
    SearchEndpoint --> SearchAssertions["success / error response assertions"]

    IdSpec["uso-search_id.spec.js"] --> IdEndpoint["POST /api/v1/search/{productId}"]
    IdEndpoint --> IdAssertions["inline Playwright assertions"]
```

USO search text ใช้ `commons/uso/api-client.js` และ `commons/uso/assertions.js`
แต่ product-id search เรียก endpoint และเขียน assertion อยู่ใน spec โดยตรง

## CompanyStore Flow

CompanyStore มี flow แยกสำหรับ `get_product_property`, `update_product_property`,
`register_store_batch`, `merge_store_batch`, `increase_qty`, `decrease_qty`
และ `get_stores`
โดย register store batch มี 1 case (TC_01) และ merge store มี 5 cases (TC_01, TC_02,
TC_03, TC_04, TC_06) และตรวจข้อมูลหลัง merge ผ่าน `get_stores`

`register_store` ใช้เตรียม stores ที่ต้องมีอยู่ก่อน merge ส่วน TC_06 ยืนยันว่า
stores ที่ไม่มีอยู่เดิมยังไม่ถูกสร้างจาก `merge_store_batch`

`register_store_batch` ตรวจการ rollback เมื่อมี store ID ซ้ำ โดยตรวจข้อมูลเดิม
ผ่าน `get_stores` หลัง request ถูกปฏิเสธ

`increase_qty` มี 8 automate-able cases จาก collection โดยไม่นับ TC_06,
ซึ่งทดสอบการเลือก store เมื่อ `store_id` ไม่ได้ส่งมา ใช้ `get_stores` เลือก store,
`add_products_store` เตรียมสินค้า และ `get_store_products` อ่าน snapshot ก่อนและหลัง
การเรียก `increase_qty` เพื่อตรวจ remain quantity และการเปลี่ยนแปลง stock

`decrease_qty` มี 9 automate-able cases จาก collection โดยไม่นับ TC_06,
ซึ่งทดสอบการเลือก store เมื่อ `store_id` ไม่ได้ส่งมา ใช้ flow เตรียมข้อมูลและตรวจสอบ stock
แบบเดียวกัน โดยทดสอบการลด `qty_limit` สำหรับ flashsale, ลด `qty` สำหรับสินค้าปกติ,
และกรณี rejected requests ที่ต้องไม่เปลี่ยน stock

`check_stock` ของ Seller 4 (`company-check-stock-seller-4.spec.js`) มี 1 case:
อ่าน store ของ seller 94, เพิ่ม product,
อ่านข้อมูลก่อน sync, เรียก `check_stock?async=0` แล้วอ่านข้อมูลหลัง sync เพื่อตรวจ
ค่าของ product ที่ได้จาก Makro

Seller 2 และ Seller 3 รันอย่างละ 1 case บน Lotus โดยเลือกเฉพาะ async=0
และ spec กำหนด host ตาม seller; ไม่รวม cases ที่ใช้ async=1
store registration requests เป็น setup แยกจาก TC; store ที่ใช้ต้องมีอยู่ก่อนรัน
และการเพิ่ม product/sync ไม่มี cleanup

Seller 5 มี 11 scenarios ตาม Postman: refresh inventory จาก 1688, เลือก store,
เพิ่ม products, อ่าน snapshot ก่อน sync, เรียก `check_stock?async=0` และอ่าน
`get_store_products` หลัง sync เพื่อตรวจผล มี scenario หนึ่งเรียก `register_store`
เพื่อใช้ store ID `28073` การ refresh, ลงทะเบียน store, การเพิ่ม product และการ sync
ไม่มี cleanup ตาม flow ต้นฉบับ endpoint refresh ของ 1688 ระบุ `dev` ไว้ตาม Postman
จึงยังชี้ไปที่ dev แม้จะกำหนด `env=uat`

Seller 4 และ Seller 5 กำหนด host เป็น Amaze ใน spec โดยไม่ขึ้นกับ
`COMPANY_STORE_HOST`; Seller 2 และ Seller 3 กำหนดเป็น Lotus เช่นกัน

`get_stores` มี 21 cases จาก TC_01–TC_11 ใน collection โดยใช้ seller ID `93`;
TC_13 ไม่รวมไว้เพราะลงทะเบียน store ใหม่แบบถาวรและไม่มี API cleanup

`update_store` มี 8 cases จาก TC_01–TC_04, TC_06 และ TC_08 ใน collection;
TC_04 แก้ไข store แบบถาวรตาม collection และไม่มี cleanup

`get_product_detail` มี 7 cases จาก TC_7.1–TC_7.3 และ TC_08–TC_11;
แต่ละเคสเตรียมสินค้าและ product properties ผ่าน API โดยใช้ `product_id` 5 หลัก
และไม่มีขั้นตอน cleanup

`get_store_product_id` มี 5 cases ครอบคลุม seller ID ที่ไม่ถูกต้อง, รายการรหัสว่าง,
รหัสที่ไม่พบ, รหัสผสม และรหัสที่ map ได้

`get_store_product_code` มี 5 cases ครอบคลุม seller ID ที่ไม่ถูกต้อง, รายการ ID ว่าง,
รหัสสินค้าที่ไม่พบ, รายการ ID ผสม และ ID ที่ map ได้

Base URL ใช้รูปแบบ `http://core-company-api.${env}-ngw.<host-domain>` และเลือก domain
ด้วย `COMPANY_STORE_HOST=lotus|amaze`

## Jenkins Execution Flow

```mermaid
flowchart TD
    Push["Git commit pushed"] --> Poll["pollSCM every ~2 minutes"]
    Manual["Build with Parameters"] --> Select["Boolean parameters"]
    Poll --> Defaults["Default parameters: all true"]
    Defaults --> Prepare
    Select --> Prepare["Prepare: deleteDir, checkout scm, npm ci"]
    Prepare --> SSODev{"RUN_SSO_DEV"}
    SSODev -->|true| SSORunDev["env=dev: SSO tests"]
    SSODev -->|false| SSOUat
    SSORunDev --> SSOUat{"RUN_SSO_UAT"}
    SSOUat -->|true| SSORunUat["env=uat: SSO tests"]
    SSOUat -->|false| USODev
    SSORunUat --> USODev{"RUN_USO_DEV"}
    USODev -->|true| USORunDev["env=dev: USO tests"]
    USODev -->|false| USOUat
    USORunDev --> USOUat{"RUN_USO_UAT"}
    USOUat -->|true| USORunUat["env=uat: USO tests"]
    SSOUat --> USODev
    USOUat --> Post["Publish JUnit and archive artifacts"]
    USORunUat --> Post
```

Pipeline เป็น sequential stages ไม่ใช่ parallel stages ดังนั้น error ใน SSO Dev/UAT
จะทำให้ stage ถัดไปถูก skip และ `post` จะทำงานเพื่อเก็บผลลัพธ์เสมอ

## Report และ Error Output

- custom reporter แสดงหัวข้อจากชื่อ spec file ครั้งแรกของแต่ละไฟล์
- `list` reporter แสดงผล pass/fail, stack trace และ error context
- เมื่อ `CI=true` จะมี JUnit XML ที่ Jenkins ใช้ publish test result
- Playwright สร้าง `test-results/` เมื่อ test fail หรือสร้าง report ตาม reporter

## ข้อสังเกตจาก Source ปัจจุบัน

- `report/error-helpers.js` มีอยู่ แต่ยังไม่ถูก import หรือเรียกใช้จาก API client
- endpoint ของ user-info และ USO ปัจจุบันใช้ `http` ขณะที่ SSO login ใช้ `https`
- `package.json` มี `test` script ที่เรียก `test:playwright` แต่ script นี้ยังไม่มี
  ในไฟล์เดียวกัน จึงควรรันด้วย `npx playwright test` หรือ script SSO/USO ที่มีอยู่
