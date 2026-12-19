# เตี๋ยวเรือโกบอยด์ · สาขา 13 สันทราย

ระบบ POS หน้าร้านและหน้าสั่งอาหารผ่าน QR Code แบบ Modular Frontend ที่พร้อมใช้งานทันทีแบบ Static Web (รองรับ GitHub Pages และ `file://`), ซิงก์บิลที่ปิดแล้วขึ้น **Google Sheets** อัตโนมัติแบบ Offline-First และวางชั้น **DataStore Adapter** สำหรับต่อฐานข้อมูลจริงอย่าง **Supabase** หรือ **REST API** ในอนาคตโดยไม่ต้องแก้หน้าจอ

---

## โครงสร้างไฟล์

| ไฟล์ / โฟลเดอร์ | หน้าที่ |
|---|---|
| `index.html` | จุดเข้าหน้าเว็บสำหรับทั้งหน้าเคาน์เตอร์พนักงานและหน้าลูกค้า (`?table=XX`) |
| `styles.css` | สไตล์หน้าจอ รองรับเดสก์ท็อป แท็บเล็ต และมือถือ |
| `i18n.js` | ระบบสลับภาษาและข้อความแปลครบ 3 ภาษา (ไทย / English / 中文) |
| `qr.js` | ตัวสร้าง QR Code สำหรับลิงก์สั่งอาหารประจำโต๊ะ |
| `site-config.js` | ค่าตั้งค่ากลางสำหรับขึ้นเซิร์ฟเวอร์ (โหมดใช้งานจริง, จำนวนโต๊ะ, PIN Hash, เมนู, Google Sheets, Cloudinary, เสียงประกาศ) |
| `js/app/01-config.js` | ค่าคงที่, `SCHEMA_VERSION = 2`, PIN Hash เริ่มต้น, ตัวจัดการจำนวนโต๊ะ (1–50 โต๊ะ) และไอคอน SVG |
| `js/app/02-dom-context.js` | อ้างอิง DOM หลักและการอ่าน `?table=` ตามจำนวนโต๊ะที่ร้านตั้งค่า |
| `js/app/03-state-storage.js` | `DataStore` Adapter (`LocalStorageAdapter` + `BroadcastChannel`), O(1) Memory Cache, Schema Migration v1→v2, Archive/Backup JSON/CSV และระบบ PIN |
| `js/app/04-ui-state.js` | สถานะหน้าจอชั่วคราวทั้งหมด (`ui`) |
| `js/app/05-helpers.js` | `escapeHtml()`, `roundMoney()`, `sha256HexSync()` / `hashPin()`, ตัวจัดรูปแบบวันที่และคำนวณยอด |
| `js/app/06-images.js` | ย่อรูปฝั่งเบราว์เซอร์และอัปโหลดผ่าน Cloudinary Unsigned Preset หรือ Signed Upload API |
| `js/app/07-sheets-sync.js` | ระบบซิงก์บิลขึ้น Google Sheets Webhook พร้อม Offline Retry Queue |
| `js/app/07d-backend-adapter.js` | ระบบเชื่อมต่อฐานข้อมูลคลาวด์ (**Supabase Realtime** + **Generic REST API**) พร้อม Row-level Diff และ Offline Write Queue |
| `js/app/07b-voice-announcer.js` | ระบบเสียงประกาศออเดอร์หน้าเคาน์เตอร์ (เสียงเบราว์เซอร์, Local Neural TTS และ Gemini TTS พร้อมสลับสำรองอัตโนมัติ) |
| `js/app/07c-ux-interactions.js` | การโต้ตอบ UX เสริม (ปัดรายการ Swipe, กดค้างยืนยัน Hold-to-Confirm, ดึงเพื่อรีเฟรช และมาตรวัดความปลอดภัย PIN) |
| `js/app/08-components-toast.js` | คอมโพเนนต์กลาง, แบดจ์สถานะซิงก์/เสียง และ Toast/Undo |
| `js/app/09-staff-views.js` | หน้าล็อกรหัส PIN พนักงาน, เคาน์เตอร์, รายละเอียดโต๊ะ, สั่งอาหารพนักงาน, จัดการเมนู และประวัติการขายพร้อม Pagination |
| `js/app/10-customer-views.js` | หน้าสั่งอาหารฝั่งลูกค้า |
| `js/app/11-modals.js` | หน้าต่างป๊อปอัปทั้งหมด รวมถึงหน้า **ตั้งค่าระบบ (7 หมวด)** และตัวเลือก `hasSize`/`hasNoodle` รายเมนู |
| `js/app/12-actions.js` | Action Handlers แยกตามหมวดงานพร้อมด่านตรวจสิทธิ์เมื่อหน้าจอล็อกอยู่ |
| `js/app/13-bootstrap.js` | `render()` หลัก, จัดการฟอร์ม/คีย์บอร์ด และการซิงก์ข้ามแท็บ/ออนไลน์ |
| `docs/google-apps-script.gs` | โค้ด Google Apps Script พร้อมนำไป Deploy เป็น Web App รับข้อมูลเข้า Google Sheets |
| `docs/supabase-schema.sql` | สคริปต์ SQL สร้างตาราง (`pos_settings`, `pos_menu_items`, `pos_orders`, `pos_staff_config`), RLS, RPC `create_customer_order` และเปิด Realtime |
| `tools/voice-server.py` | เซิร์ฟเวอร์ Local Neural TTS (`edge-tts`) สำหรับรันบนเครื่องเคาน์เตอร์ (`127.0.0.1:5050`) |
| `tools/start-voice-server.bat` | สคริปต์เปิดใช้งานเซิร์ฟเวอร์เสียง Neural บน Windows แบบคลิกเดียว |
| `food.jpg` | ภาพอาหารตัวอย่างแบบสไปรต์ |

---

## การตั้งค่ารหัส PIN พนักงาน

- **รหัส PIN เริ่มต้น:** `1234` (เก็บในโค้ดเฉพาะค่า SHA-256 Hash ที่ `STAFF_DEFAULT_PIN_HASH` ใน `js/app/01-config.js`)
- หน้าลูกค้า (`?table=01` ฯลฯ) สามารถเข้าสั่งอาหารได้ทันทีโดยไม่ติด PIN แต่หากลบ `?table=` ออกเพื่อเข้าหน้าเคาน์เตอร์ ระบบจะกั้นด้วยหน้าล็อก PIN เสมอ (ล็อกชั่วคราว 30 วินาทีเมื่อกดผิดครบ 5 ครั้ง)
- **วิธีเปลี่ยนรหัส PIN:** เข้าหน้าเคาน์เตอร์ → กด **ตั้งค่าระบบ → รหัส PIN** → เปลี่ยนรหัส 4–8 หลัก แล้วดาวน์โหลด `site-config.js` จากแท็บ **ข้อมูล** (หรือคัดลอก Hash ไปวางแทนที่ `STAFF_DEFAULT_PIN_HASH` ใน `js/app/01-config.js`) ก่อน Deploy ขึ้นโฮสต์จริง

---

## ค่าตั้งค่ากลางก่อนขึ้นใช้งานจริง (`site-config.js`) และระบบเสียงประกาศ

- **เตรียมขึ้นใช้งานหน้าร้านจริง:** ตั้งค่าจำนวนโต๊ะ, รหัส PIN, เมนู, Google Sheets และ Cloudinary ในหน้า **ตั้งค่าระบบ** จากนั้นไปที่แท็บ **ข้อมูล → ดาวน์โหลด `site-config.js`** นำมาวางทับไฟล์เดิม (ตั้ง `productionMode: true` เพื่อไม่ให้สร้างออเดอร์ตัวอย่าง)
- **ข้อควรระวังสำหรับ Public Repository:** อย่ารวมค่าลับ (`sheets.secretToken` และ `voice.geminiApiKey`) ลงใน `site-config.js` ก่อน commit ขึ้น GitHub ที่เป็นสาธารณะ ให้กรอกค่าลับเฉพาะในหน้าตั้งค่าบนเครื่องเคาน์เตอร์แทน
- **ระบบเสียงประกาศออเดอร์:** ค่าเริ่มต้นใช้เสียงของเบราว์เซอร์ (`engine: "browser"`) เพื่อให้เปิดใช้งานบน GitHub Pages ได้ทุกอุปกรณ์ทันที หากต้องการเสียงไทยแบบ Neural ฟรีบนเครื่องเคาน์เตอร์ Windows ให้เปิด `tools/start-voice-server.bat` ค้างไว้ แล้วสลับโหมดเสียงเป็น **Local Neural** ในหน้า **ตั้งค่าระบบ → เสียงประกาศ**

---

## การเชื่อมต่อ Google Sheets อัตโนมัติ (Hybrid Offline-First)

ระบบจะปิดบิลบนเครื่องเคาน์เตอร์ทันทีโดยไม่หน่วง แล้วนำบิลเข้าคิวส่งขึ้น Google Sheets เบื้องหลังอัตโนมัติ (รองรับการส่งซ้ำเมื่อเน็ตหลุดและมี `syncKey` ป้องกันบิลซ้ำ)

1. เปิด Google Sheet ที่ต้องการเก็บยอดขาย แล้วไปที่ **Extensions → Apps Script**
2. วางโค้ดจากไฟล์ `docs/google-apps-script.gs` (หรือกดคัดลอกได้จากหน้า **ตั้งค่าระบบ → Google Sheets → คัดลอกโค้ด**)
3. *(แนะนำ)* กำหนดค่า `SECRET_TOKEN` ใน Apps Script ให้ตรงกับในหน้าตั้งค่า POS
4. กด **Deploy → New deployment → Web app** โดยเลือก:
   - **Execute as:** Me
   - **Who has access:** Anyone
5. นำ Web App URL (`.../exec`) มาวางในหน้า **ตั้งค่าระบบ → Google Sheets** แล้วกด **ทดสอบเชื่อมต่อ** และ **บันทึกการตั้งค่า**

ระบบจะสร้าง 2 ชีตให้อัตโนมัติคือ **`Orders`** (สรุปบิลรายใบ) และ **`OrderItems`** (รายละเอียดรายจานสำหรับทำ Pivot Table วิเคราะห์เมนูขายดี)

---

## การตั้งค่าอัปโหลดรูปอาหาร (Cloudinary หรือ Signed API)

ค่า Credentials ถูกนำออกจากซอร์สโค้ดแล้ว สามารถตั้งค่าได้ 2 แบบที่ **ตั้งค่าระบบ → อัปโหลดรูป**:
- **Cloudinary Unsigned Preset:** กรอก `Cloud Name`, `Unsigned Upload Preset` และ `Folder`
- **Signed Upload API Endpoint (แนะนำสำหรับโปรดักชัน):** ระบุ URL ของ Backend / Edge Function ที่ลงนามอัปโหลดให้ ระบบจะส่งรูปผ่าน Endpoint นี้โดยอัตโนมัติ

---

## การเชื่อมต่อฐานข้อมูลคลาวด์ Supabase / REST API (`DataStore.useAdapter`)

ระบบรองรับการซิงก์ออเดอร์ข้ามอุปกรณ์แบบเรียลไทม์ (ลูกค้าสแกน QR สั่งอาหารจากมือถือ → เด้งขึ้นหน้าเคาน์เตอร์พร้อมเสียงประกาศทันที) ผ่าน **Supabase (PostgreSQL + Realtime + RLS)** และ **Generic REST API** โดยยังคงทำงานแบบ Offline-First (ค่าเริ่มต้นเป็น `provider: "local"`):

### ตั้งค่า Supabase ใน 5 ขั้นตอน
1. **สร้างโปรเจกต์ Supabase:** เข้า [supabase.com](https://supabase.com) → **New Project** (แนะนำ Region `ap-southeast-1` Singapore)
2. **สร้างตาราง, RLS และ Realtime:** เปิด **SQL Editor → New query** แล้วคัดลอกสคริปต์จาก `docs/supabase-schema.sql` (หรือกดคัดลอกจาก **ตั้งค่าระบบ → คลาวด์ → คัดลอก SQL Schema**) แล้วกด **Run**
3. **สร้างบัญชีพนักงานเคาน์เตอร์:** ไปที่ **Authentication → Users → Add user** สร้างอีเมล/รหัสผ่านของร้าน (ติ๊ก **Auto Confirm User** และปิด Public Sign-up) เพื่อให้เครื่องเคาน์เตอร์มีสิทธิ์ `authenticated` ตาม RLS
4. **คัดลอก Project URL และ Anon Key:** ไปที่ **Project Settings → API** คัดลอกเฉพาะ **Project URL** และ **anon / publishable key** *(ห้ามนำ `service_role` key มาใช้ฝั่งหน้าเว็บเด็ดขาด)*
5. **เชื่อมต่อและส่งเมนูขึ้นคลาวด์:** เปิดหน้าเคาน์เตอร์ → **ตั้งค่าระบบ → คลาวด์** เลือก **Supabase Cloud + Realtime** กรอก URL/Key, ล็อกอินบัญชีพนักงาน, กด **ทดสอบเชื่อมต่อ** และ **ส่งข้อมูลขึ้นคลาวด์** จากนั้นดาวน์โหลด `site-config.js` (ตั้ง `productionMode: true`) ก่อน Deploy ขึ้น GitHub Pages
6. **ซิงก์ค่า Google Sheets และ Cloudinary เฉพาะพนักงาน (ไม่ขึ้น GitHub):** หลังจากล็อกอินบัญชีพนักงานในแท็บ **คลาวด์** แล้ว ให้กรอกค่าในแท็บ **Google Sheets** และ **อัปโหลดรูป (Cloudinary)** แล้วกดบันทึก ระบบจะเก็บค่าไว้ในตาราง `pos_staff_config` (เปิดสิทธิ์ RLS เฉพาะ `authenticated` เท่านั้น) ทำให้พนักงานทุกเครื่องที่ล็อกอินได้รับค่าอัตโนมัติโดยไม่ต้องกรอกซ้ำและไม่เปิดเผยข้อมูลลับใน GitHub

สำหรับเซิร์ฟเวอร์ **Custom REST API** สามารถเลือกโหมด **Custom REST API** ในแท็บ **คลาวด์** และระบุ Base URL (รองรับ `GET /state`, `POST /orders`, `PATCH/DELETE /orders/:id`, `PUT /menu`, `PUT /settings`) ได้ทันทีเช่นกัน
