# SSO API tests

เอกสารนี้อธิบายโครงสร้าง SSO, หน้าที่ของแต่ละโฟลเดอร์ และ API ที่ชุดทดสอบเรียกใช้
ชื่อ endpoint ด้านล่างประกอบจากค่า environment ใน `endpoints/sso/sso-service-endpoints.js`

## โครงสร้างไฟล์

| ที่อยู่ | หน้าที่ |
| --- | --- |
| `testcases/sso/*.spec.js` | ชื่อ TC, `test(...)` และลำดับการทดสอบของแต่ละชุด |
| `commons/sso/api-client/<endpoint>.js` | ส่ง request ตาม endpoint โดยแยกไฟล์ตามเส้นทาง |
| `commons/sso/assertions/<endpoint>.js` | เปรียบเทียบ response กับ expected ของ endpoint เดียวกัน |
| `commons/sso/sso-test-helpers.js` | setup ที่ใช้ร่วมกันและเลือก/ข้าม tests ตาม tag |
| `dataset/sso/sso-test-data.js` | ตัวสร้าง test payload, registration data และ client ID |
| `dataset/sso/sso-authentication-data.js` | ข้อมูลสำหรับขอ token แยกตาม environment (`SSO_TOKEN_REQUEST_DATA`) |
| `endpoints/sso/sso-service-endpoints.js` | รวม URL ของ Authentication, Kong และ Authorization Service |
| `report/expect-report.js` | เชื่อม assertion กับรายงาน Playwright และเก็บรายละเอียด assertion |

ชื่อ TC และ declarations (`test(...)`/`taggedTest(...)`) อยู่ใน `.spec.js` โดยตรง;
Playwright ค้นพบเฉพาะไฟล์เหล่านี้

### ลำดับการทำงานของแต่ละ spec

แต่ละ TC เก็บลำดับการทำงานไว้ใน spec: เตรียมข้อมูลเมื่อจำเป็น, เรียก API ของเส้นนั้น,
แล้วตรวจ response ด้วย assertion ของเส้นเดียวกัน. Flow, payload, endpoint และ expected
values ยังคงตาม Postman/JSON; shared helpers ใช้เฉพาะขั้นตอนที่ซ้ำกันจริง

### API และ flow helpers

| ไฟล์ | ฟังก์ชัน | หน้าที่ |
| --- | --- | --- |
| `commons/sso/api-client/create-client.js` | `createClient` | สร้าง client |
| `commons/sso/api-client/get-client.js` | `getClient`, `getClientViaKong`, `getKongClientUrl` | อ่าน client โดยตรงหรือผ่าน Kong |
| `commons/sso/api-client/login.js` | `login` | เรียก Password หรือ Client Credentials Grant |
| `commons/sso/api-client/logout.js` | `logout` | ส่ง refresh-token logout request |
| `commons/sso/api-client/register.js` | `register` | ลงทะเบียนผู้ใช้ |
| `commons/sso/api-client/user-info.js` | `requestAccessToken`, `requestUserInfo` | ขอ token และอ่าน user-info |
| `commons/sso/api-client/authorization-service-api.js` | `validateConfiguration`, `createClientRecord`, `createEndpoint`, `listEndpoints`, `createEndpointAndFind`, `grantRealm`, `grantClient`, `syncOpa`, `deleteEndpoint` | เตรียม/ลบ permission สำหรับ Get Client |
| `commons/sso/api-client/json-http.js` | `jsonResponse`, `getJson`, `postJson`, `postKongJson`, `deleteJson` | ส่ง JSON request; รักษารูป `{ response, body }` |
| `commons/sso/api-client/realm-url.js` | `withRealm` | แทนค่า realm ใน URL |
| `commons/sso/sso-test-helpers.js` | `createClientForTest`, `createClientAndRegisterUser`, `getClientForTest`, `taggedTest` | ลด setup/tag ที่ซ้ำกัน |

`createEndpointAndFind` ส่งผล list กลับให้ test ตรวจสอบ และเลือก endpoint ID
ก่อนเรียก grants; ไม่ตรวจ status ของ response จากการสร้าง endpoint

### Response assertions

| ไฟล์ | หน้าที่ |
| --- | --- |
| `commons/sso/assertions/create-client.js` | ตรวจผลการสร้าง client และ validation errors |
| `commons/sso/assertions/get-client.js` | ตรวจผลการอ่าน client, route errors, not found และ authorization failures |
| `commons/sso/assertions/login.js` | ตรวจ token fields และ login success/error |
| `commons/sso/assertions/logout.js` | ตรวจ logout response และไม่เปิดเผย token |
| `commons/sso/assertions/register.js` | ตรวจ register response และข้อมูลหลัง login |
| `commons/sso/assertions/user-info.js` | ตรวจ token และ user-info success/error |
| `commons/sso/assertions/shared-response-assertions.js` | ตรวจ HTTP status, response fields/types และ common success/error shape |

## API endpoints ตามบริการ

`{realm}` ใช้ค่า `PARTNERS_REALM` (default `partners`) และ `{clientId}` คือ client ID
ที่ส่งให้ API

### Authentication direct service

| Method และ path | หน้าที่ | API client |
| --- | --- | --- |
| `POST /internal/v1/clients/{realm}` | สร้าง public หรือ confidential client | `createClient` |
| `GET /internal/v1/clients/{realm}/{clientId}` | อ่าน client metadata/secret | `getClient` |
| `POST /api/v1/auth/{realm}/register` | ลงทะเบียนผู้ใช้ | `register` |
| `GET /api/v1/auth/{realm}/userinfo` | อ่านข้อมูลผู้ใช้จาก Bearer token | `requestUserInfo` |

### Kong

| Method และ path | หน้าที่ | API client |
| --- | --- | --- |
| `POST /api/v1/auth/{realm}/login` | Login ด้วย password หรือ client credentials | `login` |
| `POST /api/v1/auth/{realm}/logout` | ยกเลิก session ด้วย refresh token | `logout` |
| `GET /internal/v1/clients/{realm}/{clientId}` | Get Client ผ่าน Kong และตรวจ authorization | `getClientViaKong` |
| `POST /partners/v1/login` | ขอ access token สำหรับ user-info tests โดยส่ง form data | `requestAccessToken` |

### Authorization Service

| Method และ path | หน้าที่ |
| --- | --- |
| `POST /v1/admin/realms/{realm}/clients` | เพิ่ม client record ที่ใช้กำหนดสิทธิ์ |
| `POST /v1/api-catalog/endpoints` | สร้าง endpoint ใน API catalog |
| `GET /v1/api-catalog/endpoints?page=1&page_size=20&method=GET` | ค้นหา endpoint หลังสร้างเพื่อใช้ ID ใน grant |
| `POST /v1/admin/realms/{realm}/grants` | ให้สิทธิ์ endpoint กับ realm |
| `POST /v1/admin/realms/{realm}/clients/{clientId}/grants` | ให้สิทธิ์ endpoint กับ client |
| `POST /internal/opa/sync` | sync policy หลังแก้ grant หรือลบ endpoint |
| `DELETE /v1/api-catalog/endpoints` | ลบ endpoint โดยส่ง `{ "ids": ["..."] }` |

## Test cases ในแต่ละ spec

| Spec | สิ่งที่ทดสอบ |
| --- | --- |
| `create-client.spec.js` | ไม่มี client ID, สร้าง public/confidential client, attributes, duplicate ID, invalid realm, default fields และข้อมูลขัดแย้ง |
| `get-client.spec.js` | 10 cases: route parameters, อ่าน client, invalid realm/client, ไม่มีหรือ token ผิด และ role/partner ที่ไม่มีสิทธิ์ |
| `login.spec.js` | Password Grant ด้วย username/email, password/client secret ผิด, validation, realm และ Client Credentials Grant |
| `logout.spec.js` | logout ปกติ/public client, realm ผิด, ใช้ access token แทน refresh token, logout ซ้ำ และ ignore field ที่ไม่รู้จัก |
| `register.spec.js` | register success, required fields, unknown fields, duplicate role, validation ของ realm/password/phone/email และข้อมูลซ้ำ |
| `user-info.spec.js` | user-info ด้วย token ปกติ, token ตัวพิมพ์ใหญ่/ไม่ถูกต้อง และไม่มี Authorization header |

`get-client.spec.js` เตรียม client, ผู้ใช้, Authorization client record, endpoint,
realm/client grants และ policy sync ก่อนเรียก Get Client; หลังจบจะลบ endpoint และ sync policy
แต่ไม่ได้ลบ client, ผู้ใช้, client record หรือ grants ที่สร้างไว้ จึงควรรันใน environment
ทดสอบที่อนุญาตให้เกิด side effects เหล่านี้

## การตั้งค่าและคำสั่งรัน

| Environment variable | ใช้กับ | ค่าเริ่มต้น |
| --- | --- | --- |
| `env` | เลือก environment สำหรับ URL | `dev` |
| `PARTNERS_REALM` | เลือก realm | `partners` |
| `CORE_AUTHEN_SERVICE` | base URL ของ Authentication direct service | `http://core-authentication-api.${env}-ngw.amaze-x.com` |
| `CORE_AUTHEN_SERVICE_KONG` | base URL ของ Kong SSO routes | `https://${env}-partner-api.amaze-x.com/authentication` |
| `CORE_AUTHORIZATION_SERVICE_${ENV}` | base URL ของ Authorization Service โดย `${ENV}` เป็น `DEV` หรือ `UAT` | `http://core-authorization-api.${env}-ngw.amaze-x.com` |
| `CORE_AUTHORIZATION_SERVICE` | fallback base URL ของ Authorization Service | ใช้เมื่อไม่มีค่าราย environment |
| `CORE_AUTHORIZATION_ACTOR_${ENV}` | actor header โดย `${ENV}` เป็น `DEV` หรือ `UAT` | `Test` |
| `CORE_AUTHORIZATION_ACTOR` | fallback actor header | ใช้เมื่อไม่มีค่าราย environment |
| `tag` | เลือก test ที่ติด tag ตรงกัน (`smoke` หรือ `regression`) ใน specs ที่ใช้ `taggedTest` | ไม่กรอง |

Client Credentials TC4.1 ใช้ client ที่ TC3.1 สร้างไว้ตาม Postman `rand_client`;
จึงต้องรัน TC3.1 ก่อน TC4.1 ไม่ควรรัน TC4.1 เดี่ยว ๆ
Login TC1.2 และ Logout TC1.1 ส่ง `client_secret` เป็นค่าว่างตาม Postman

ตัวอย่าง:

```bash
npx playwright test testcases/sso
env=uat npx playwright test testcases/sso/get-client.spec.js
tag=smoke npx playwright test testcases/sso
```

ข้อมูลสำหรับขอ token อยู่ใน `SSO_TOKEN_REQUEST_DATA` ใน `dataset/sso/sso-authentication-data.js`; เก็บ credential จริงในแหล่ง
จัดการ secret ที่เหมาะสม และอย่าใส่ค่า credential/token ลงในเอกสารหรือ log
