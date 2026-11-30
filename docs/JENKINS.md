# Pipeline Jenkins บนเครื่อง Local

โปรเจกต์นี้มี Jenkins Declarative Pipeline เดียว โดยทำงานและแสดงผลใน Jenkins
ดังนี้:

```text
Dev
├── Dev Checkout and install
└── Run Dev API tests
   ├── SSO Dev (parallel)
   └── USO Dev (parallel)
UAT (starts after Dev completes)
├── UAT Checkout and install
└── Run UAT API tests
   ├── SSO UAT (parallel)
   └── USO UAT (parallel)
```

Pipeline แบ่งเป็น 2 ช่วงตามลำดับ: `Dev` ต้องจบก่อนจึงเริ่ม `UAT` โดย SSO และ USO
ใน Dev ทำงานแบบ parallel และบันทึกผลแยกกัน. UAT จะตรวจผลของ suite คู่กัน:
SSO UAT รันต่อเมื่อ SSO Dev ผ่าน และ USO UAT รันต่อเมื่อ USO Dev ผ่าน. ถ้า suite
ใดใน Dev fail จะ skip เฉพาะ UAT ของ suite นั้น ส่วนอีก suite ยังไปต่อได้. Output
report แยกตาม suite/environment และทุก environment มี checkbox parameter ของตัวเอง
โดยค่าเริ่มต้นจะถูกเลือกไว้

## เปิด Jenkins บนเครื่อง Local

เลือกใช้ Jenkins เพียง **หนึ่ง** runtime ต่อหนึ่ง port เท่านั้น. หาก `127.0.0.1:8080`
ถูกใช้โดย Jenkins ที่ติดตั้งบนเครื่องอยู่แล้ว ให้ใช้ instance นั้นต่อไป หรือหยุดมัน
ก่อนเริ่ม Docker container เพื่อไม่ให้สอง instance ใช้ port เดียวกัน.

สำหรับ Jenkins ที่รันด้วย Docker ให้เปิด Docker Desktop ก่อน แล้วรันคำสั่งนี้ที่ root
ของ repository:

```bash
docker compose up -d --build
docker compose ps
docker compose logs --follow jenkins
```

เปิด `http://127.0.0.1:8080` แล้วอ่าน initial administrator password ได้จาก log
หรือด้วยคำสั่งนี้:

```bash
docker compose exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```

ทำตาม setup wizard โดยเลือก **Install suggested plugins** แล้วตรวจใน
**Manage Jenkins → Plugins** ว่ามี Pipeline: Declarative, Git, JUnit, Credentials
Binding, Pipeline Stage View, Pipeline Graph View, HTML Publisher และ Timestamper.
Image นี้ติดตั้ง Git, Node.js และ npm ไว้แล้ว ตรวจรุ่นได้ด้วย
`docker compose exec jenkins node --version`.

ไม่มี plugin เพิ่มที่ pipeline นี้ต้องใช้: Jenkins instance ที่ตรวจมีครบทุกตัวข้างต้น
แล้ว. อย่าติดตั้ง Blue Ocean เพิ่มเพื่อแก้ปัญหา display; ให้ใช้ **Pipeline Overview**
จาก Pipeline Graph View ซึ่งรองรับ nested/parallel stages โดยตรง.

สร้างบัญชี admin ของตัวเองและอย่าเปิด anonymous read access หาก Jenkins ไม่ได้ใช้
เฉพาะบนเครื่องส่วนตัว

## ตั้งค่า credentials

ไปที่ **Manage Jenkins → Credentials → System → Global credentials → Add Credentials**
แล้วเพิ่ม SSH Username with private key สำหรับ clone repository (ตัวอย่าง ID:
`automate-core-git-ssh`) ก่อนสร้าง job.

> ปัจจุบัน `dataset/sso/sso-authentication-data.js` มีข้อมูลสำหรับเรียก SSO อยู่ใน source code
> จึงไม่ควรใช้กับ Jenkins ที่หลายคนเข้าถึงได้ก่อนย้าย secret ไปเป็น Jenkins
> Credentials และ bind เฉพาะช่วงที่รัน test. ห้ามพิมพ์ token, credential,
> Authorization header หรือ response ที่มีข้อมูลส่วนบุคคลลง Console Output.

SSO Get Client ใช้ `Test` เป็นค่าเริ่มต้นสำหรับ header `X-Actor`; สามารถ override
ด้วย `CORE_AUTHORIZATION_ACTOR_DEV`/`CORE_AUTHORIZATION_ACTOR_UAT` หรือ
`CORE_AUTHORIZATION_ACTOR`. Base URL ของ Authentication, Kong และ Authorization
Service ใช้ host ตาม `env` โดยมี dev เป็นค่าเริ่มต้น. Flow สร้าง client, user,
authorization records/grants และ sync policy;
teardown ลบเฉพาะ endpoint และ sync policy จึงควรรันกับ QA environment ที่อนุญาตเท่านั้น.

## สร้าง Jenkins Job

1. เลือก **New Item** → **Pipeline** แล้วตั้งชื่อเป็น `automate-core`
2. ในส่วน **Pipeline** ให้เลือก **Pipeline script from SCM**
3. เลือก **Git** แล้วกรอก repository URL:
   `git@git.amaze-x.com:automate/qa-automate-core-service.git`.
4. เลือก Jenkins SSH credential ที่มีสิทธิ์อ่าน repository นี้ แล้วเลือก branch
   `*/develop` และกำหนด Script Path เป็น `Jenkinsfile`
5. กด Save แล้วเลือก **Build Now** หนึ่งครั้ง Jenkins จะแสดง checkbox parameters
   หลัง build แรก

หลังจากนั้น ให้ใช้ **Build with Parameters** เพื่อติ๊กหรือเอาติ๊กออกจาก
`RUN_SSO_DEV`, `RUN_SSO_UAT`, `RUN_USO_DEV` และ `RUN_USO_UAT`

## เงื่อนไขการรัน Pipeline

`pollSCM('H/2 * * * *')` จะตรวจ Git branch ที่กำหนดไว้ทุกประมาณ 2 นาที
Jenkins จะสร้าง build อัตโนมัติเมื่อมีการ push Git commit ใหม่. ตอนนี้ไม่มี
เงื่อนไขจำกัดไฟล์ด้วย `changeset` หรือ path filter ดังนั้นการแก้ไขไฟล์ใด ๆ ใน
repository แล้ว push commit จะ trigger pipeline และจะรัน Dev ก่อน จากนั้นจึงรัน UAT.

สำหรับ **Build with Parameters** เป็นการสั่งรันด้วยมือ จึงไม่ตรวจ Git changelog
และจะรันเฉพาะ checkbox ที่ติ๊กไว้ทันที แม้ไม่มี commit ใหม่ ให้เอาเครื่องหมายถูก
ออกจาก environment ที่ไม่ต้องการรัน

หากต้องการ trigger ทันทีแทนการ polling ให้ตั้งค่า webhook จาก Git server มายัง
Jenkins URL โดย Jenkins ที่เปิดใช้แค่ `localhost` จะรับ webhook จากภายนอกโดยตรง
ไม่ได้ จึงกำหนด polling เป็นค่าเริ่มต้นสำหรับการใช้งานบนเครื่อง local

Jenkins จะเก็บ Playwright artifacts และเผยแพร่ JUnit results ของแต่ละ
suite/environment ที่รัน

## ดูผลและ log ให้เข้าใจง่าย

หลัง build ให้เปิด **Pipeline Overview** หรือ **Stage View** เพื่อดู `Dev` และ
`UAT`. แต่ละช่วงจะแสดง `Dev/UAT Checkout and install` ตามด้วย `Run Dev/UAT API tests`
ซึ่งมี SSO และ USO เป็น child stages แบบ parallel. ใน UAT suite ที่ Dev ไม่ผ่านจะ
เป็น skipped เฉพาะตัวเอง และ suite ที่ Dev ผ่านจะรันต่อ. Build รวมยังเป็น `FAILURE`
ถ้ามี Dev suite ใด fail

Jenkins จะอ่าน `test-results/{suite}-{environment}/junit.xml` และแสดงใน
**Test Results**. แต่ละ suite สร้าง HTML report ที่
`playwright-report/{suite}-{environment}/` และ publish เป็น link แยกในหน้า build;
trace จะถูก archive ใน `test-results/` เมื่อ Playwright retry/fail.
หน้า report ที่ publish มีปุ่มเดียวชื่อ **ดู report html** สำหรับเปิด standalone test summary
โดยไฟล์ summary อยู่ในโฟลเดอร์เดียวกับ Playwright report และใช้ relative path;
หน้าเดียวกันยังแสดง Playwright report. Standalone report แยก runtime error
ออกจาก assertion failure และแสดงชนิด error, ข้อความ, ตำแหน่งไฟล์/บรรทัด และ stack trace
ไฟล์ HTML ที่เก็บใน artifacts จะมี environment, วัน-เดือน-ปี, เวลา และ process ID
ในชื่อไฟล์เพื่อแยกรอบรัน; `index.html` ยังคงเป็น entry point สำหรับ Jenkins Publish HTML

Console Output ไม่พิมพ์ response body แล้ว. USO จะ log เฉพาะ operation, HTTP status,
API status และ result count; `list` reporter แสดงชื่อ test และ stack trace เฉพาะตอน
fail. Pipeline unset `NO_COLOR` ก่อนรันเพื่อไม่ให้ warning ANSI จาก environment
กลบผล test.

## Capacity ของงาน parallel

Jenkins instance ปัจจุบันมี built-in executors 2 ตัว จึงรัน SSO และ USO ใน
environment เดียวกันพร้อมกันได้. UAT จะรอจนกว่า Dev จบ ไม่ว่า executor จะว่างหรือไม่.
หากต้องการให้ SSO และ USO ทำพร้อมกันจริง ต้องเตรียม capacity อย่างน้อย 2
executor/agent และตรวจว่า Dev/UAT
รองรับ load พร้อมกันได้.

สำหรับ Jenkins ที่ใช้งานจริง แนะนำ agent label เช่น `api-test` จำนวน 2 agent
(agent ละ 1 executor) แทนการเพิ่ม executor บน built-in node. สำหรับ local test
สามารถเพิ่ม executors ที่ **Manage Jenkins → Nodes → Built-In Node → Configure**
ได้ตาม CPU/memory แต่ไม่ควรรันหลาย job ที่ใช้ secret เดียวกันบน node เดียว. Pipeline
นี้ใช้ `agent none` ที่ top-level และกำหนด agent/timeout ต่อ environment. SSO และ
USO ใช้ workspace เดียวกันภายใน environment แต่เขียน output คนละโฟลเดอร์. ไม่ใช้
`failFast true` เพื่อเก็บผล failure ของทั้ง SSO และ USO.

## ตรวจสอบหลังตั้งค่า

สั่ง **Build with Parameters** แล้วเลือก `RUN_SSO_DEV`, `RUN_SSO_UAT`,
`RUN_USO_DEV` และ `RUN_USO_UAT`. ถ้า SSO Dev fail แต่ USO Dev ผ่าน ควรเห็น SSO UAT
เป็น skipped และ USO UAT ทำงานต่อ ขณะที่ build รวมเป็น `FAILURE`.

หากเปิด `127.0.0.1:8080` ไม่ได้ ให้เปิด Docker Desktop ก่อน แล้วตรวจ
`docker compose ps` และ `docker compose logs jenkins`. หาก Docker แจ้งว่า
ต่อ daemon ไม่ได้ แปลว่า Docker Desktop/Colima ยังไม่เริ่มหรือเลือก Docker context
ไม่ถูกต้อง.

## เอกสารอ้างอิง Jenkins

- [Declarative Pipeline syntax](https://www.jenkins.io/doc/book/pipeline/syntax/)
- [Managing nodes and executors](https://www.jenkins.io/doc/book/managing/nodes/)
- [Using credentials](https://www.jenkins.io/doc/book/using/using-credentials/)
- [Recording tests and artifacts](https://www.jenkins.io/doc/pipeline/tour/tests-and-artifacts/)
