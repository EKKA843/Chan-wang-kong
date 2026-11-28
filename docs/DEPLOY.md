# คู่มือขึ้นเว็บจริง: Railway + Cloudflare + Clerk

โดเมน: **chanwangkong.com** · โค้ด: **github.com/EKKA843/Chan-wang-kong** · ที่วางเว็บ: **Railway (Hobby)**

ทำตามลำดับ 1 → 7 ใช้เวลารวมราว 1–2 ชั่วโมง (ส่วนใหญ่คือรอ DNS)

```
ผู้ใช้ ──https──▶ Cloudflare (DNS + HTTPS + กันโจมตี) ──▶ Railway (server + หน้าเว็บ + volume /data)
                         │
                         └──▶ Clerk (clerk.chanwangkong.com ฯลฯ — ระบบล็อกอิน)
```

---

## 1. Clerk: สร้าง production instance

ระบบล็อกอินตอนนี้เป็นโหมดทดสอบ (`pk_test_`) ใช้กับเว็บจริงไม่ได้

1. เข้า https://dashboard.clerk.com → เลือกแอปของคุณ
2. ด้านบนมีปุ่ม **Development** → กด → **Create production instance**
3. ใส่โดเมน `chanwangkong.com` → เลือก **Clone development settings** (ใช้การตั้งค่าเดิม)
4. ไปที่เมนู **Domains** → Clerk จะแสดง DNS record (ชนิด CNAME) ประมาณ 4–5 อัน
5. เปิด Cloudflare แท็บใหม่ → เลือกโดเมน → **DNS** → **Records** → **Add record** ใส่ทีละอันตามที่ Clerk บอก
   - Type: `CNAME`, Name / Target: ตามที่ Clerk แสดง
   - **Proxy status: ปิด (เมฆสีเทา "DNS only")** ← สำคัญมาก ถ้าเป็นเมฆสีส้ม Clerk จะตรวจไม่ผ่าน
6. กลับมาที่ Clerk กด verify รอจนขึ้นเครื่องหมายถูกครบ (ไม่กี่นาที–หลายชั่วโมง) แล้วกด **Deploy certificates**
7. ไปที่ **API Keys** ของ production คัดลอก `pk_live_...` และ `sk_live_...` เก็บไว้ (ใช้ในข้อ 3)

**ล็อกอินด้วย Google / Facebook:** โหมด production ต้องสร้าง OAuth ของตัวเอง (Clerk มีคู่มือในหน้า SSO connections ของแต่ละเจ้า) ถ้ายังไม่พร้อม **ปิดไว้ก่อน ใช้อีเมลอย่างเดียวได้** แล้วค่อยเปิดทีหลัง

> ผู้ใช้ของ production แยกจากโหมดทดสอบ — คุณต้องสมัครใหม่บนเว็บจริง และจะได้ User ID ใหม่ (ทำในข้อ 6)

---

## 2. Railway: สร้างโปรเจกต์จาก GitHub

1. https://railway.com/new → **Deploy from GitHub repo** → เลือก `EKKA843/Chan-wang-kong`
   (ถ้าไม่เห็น repo ให้กด Configure GitHub App แล้วอนุญาต repo นี้)
2. Railway จะเริ่ม build ทันที — **ปล่อยให้ fail รอบแรกได้** เพราะยังไม่ได้ใส่ค่าในข้อ 3
3. คลิกที่ service → **Settings**
   - **Region**: เลือก **Southeast Asia (Singapore)** ใกล้ไทยที่สุด
   - **Build Command**: เว้นว่าง (ใช้สคริปต์ `build` ใน package.json อยู่แล้ว)
   - **Start Command**: `npm start`
   - **Healthcheck Path**: `/api/health`
   - **Restart Policy**: On Failure

### สร้าง volume (ที่เก็บฐานข้อมูลและรูป — ไม่หายตอน deploy ใหม่)

1. ในหน้าโปรเจกต์ คลิกขวาที่พื้นที่ว่าง (หรือกด `Ctrl+K`) → **Volume** / **New Volume**
2. เลือก service ของเว็บ → **Mount path: `/data`**
3. เว็บจะเก็บ `shop.db`, `uploads/`, `vapid.json`, `backups/` ไว้ในนี้เอง (ไม่ต้องตั้งค่าเพิ่ม)
4. ถ้าใน volume มีเมนู **Backups** ให้เปิด **Daily** ไว้ด้วย

---

## 3. ใส่ตัวแปร (Variables)

service → **Variables** → **Raw Editor** → วางชุดนี้ แล้วแก้ค่าที่มี `<...>`

```env
# ระบบ build ของ Railway: ให้รัน server ของเรา ไม่ใช่เสิร์ฟแค่ไฟล์หน้าเว็บ
RAILPACK_NO_SPA=1

# Clerk (production) — ค่าจากข้อ 1.7
CLERK_PUBLISHABLE_KEY=<pk_live_...>
CLERK_SECRET_KEY=<sk_live_...>
VITE_CLERK_PUBLISHABLE_KEY=<pk_live_... ตัวเดียวกับด้านบน>

# ใส่ทีหลังในข้อ 6
ADMIN_USER_IDS=

# ร้าน
SHOP_NAME=ชั้นวางของ
PROMPTPAY_ID=<เลขพร้อมเพย์>
PROMPTPAY_NAME=<ชื่อบัญชีผู้รับ>
CONTACT_URL=https://www.facebook.com/beam.ekkawat/

# โดเมน
APP_URL=https://chanwangkong.com
CLIENT_ORIGIN=https://chanwangkong.com

# อยู่หลัง Cloudflare + Railway
BEHIND_CLOUDFLARE=1
TRUST_PROXY=1

# ออเดอร์
PAYMENT_TIMEOUT_MINUTES=60
MAX_PENDING_ORDERS=1
MAX_EXPIRED_ORDERS_PER_DAY=3

# อีเมลแจ้งเตือน (ไม่บังคับ — ดูวิธีตั้ง Gmail ใน server/.env.example)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
MAIL_FROM=
```

- ไม่ต้องใส่ `PORT` — Railway ตั้งให้เอง
- `VITE_CLERK_PUBLISHABLE_KEY` ถูกฝังลงหน้าเว็บ**ตอน build** ถ้าเปลี่ยนต้อง redeploy
- กด **Deploy** (หรือ Railway จะ deploy ใหม่ให้เองเมื่อแก้ตัวแปร) → ดูแท็บ **Deployments → Logs** ควรเห็น `API พร้อมใช้งานที่ ...`

> ถ้าเปิดลิงก์ `xxx.up.railway.app` ที่ Railway ให้มา จะ**ล็อกอินไม่ได้** เป็นเรื่องปกติ — Clerk production ใช้ได้เฉพาะ `chanwangkong.com` ทำข้อ 4 ต่อได้เลย

---

## 4. ผูกโดเมน chanwangkong.com เข้ากับ Railway

### ใน Railway
service → **Settings** → **Networking** → **Public Networking** → **+ Custom Domain** → พิมพ์ `chanwangkong.com`
(ถ้าถามพอร์ต ให้เลือกพอร์ตที่ Railway แนะนำ)

Railway จะแสดง record 2 อัน: **CNAME** และ **TXT** — **ต้องใส่ทั้งสองอัน** ไม่งั้นโดเมนไม่ผ่าน (ขึ้น 404)

### ใน Cloudflare → DNS → Records
| Type | Name | Target / Content | Proxy |
|---|---|---|---|
| `CNAME` | `@` | ค่าที่ Railway ให้ (เช่น `xxxx.up.railway.app`) | **เปิด (เมฆสีส้ม)** |
| `TXT` | ตามที่ Railway ให้ | ตามที่ Railway ให้ | – |

### ตั้งค่า SSL ใน Cloudflare (สำคัญ)
- **SSL/TLS → Overview → เลือก `Full`**
  - ⚠️ **ไม่ใช่ `Full (strict)`** — Railway ระบุว่าใช้กับ strict ไม่ได้
  - ⚠️ **ไม่ใช่ `Flexible`** — จะเกิด `ERR_TOO_MANY_REDIRECTS`
- **SSL/TLS → Edge Certificates → Always Use HTTPS: เปิด**
- **Network → WebSockets: เปิด** (ค่าเริ่มต้นเปิดอยู่แล้ว — แชทต้องใช้)

### (ไม่บังคับ) ให้ www.chanwangkong.com ใช้ได้ด้วย
1. เพิ่ม `CNAME` Name `www` Target `chanwangkong.com` Proxy เปิด
2. **Rules → Redirect Rules** → สร้างกฎ: ถ้า hostname = `www.chanwangkong.com` → redirect 301 ไป `https://chanwangkong.com` (เลือก preserve path)

รอ Railway ขึ้นสถานะโดเมนสีเขียว (ปกติไม่กี่นาที บางครั้งนานถึงหลายชั่วโมง)

---

## 5. เปิดเว็บครั้งแรก

เข้า **https://chanwangkong.com** → ควรเห็นหน้าร้าน (ยังไม่มีสินค้า — ฐานข้อมูลบน Railway เริ่มต้นใหม่)

---

## 6. ตั้งตัวเองเป็นผู้ขาย

1. บนเว็บจริง กด **เข้าสู่ระบบ** → สมัครด้วยอีเมลของคุณ
2. เข้า **https://chanwangkong.com/admin** → หน้าจะบอกว่าไม่มีสิทธิ์ และ**แสดง User ID ของคุณ** (`user_...`) → คัดลอก
3. Railway → Variables → ใส่ `ADMIN_USER_IDS=user_...` → Railway deploy ใหม่ให้เอง (1–2 นาที)
4. รีเฟรชเว็บ → เมนู **หลังร้าน** จะขึ้น

---

## 7. ตั้งค่าร้าน + ทดสอบก่อนเปิดขาย

**ตั้งค่า:** หลังร้าน → โปรไฟล์ผู้ขาย (ชื่อ, รูป) → หมวดหมู่ → ลงสินค้า

> ข้อมูลในเครื่องคุณ (สินค้าที่ลองลงไว้) **ไม่ได้ย้ายขึ้นไปเอง** วิธีที่ง่ายที่สุดคือลงสินค้าใหม่บนเว็บจริง
> (ถ้าสินค้าเยอะและอยากย้ายทั้งชุด บอก Claude ให้ทำปุ่ม "นำเข้าไฟล์สำรอง" เพิ่ม)

**ทดสอบ (ใช้อีกบัญชีหนึ่งเป็นลูกค้า เช่น หน้าต่าง incognito):**
- [ ] สั่งซื้อ → สแกน QR ด้วยแอปธนาคาร → **ชื่อบัญชีผู้รับตรงกับของคุณ** → โอน 1 บาท (ตั้งราคาสินค้าทดสอบ 1 บาท)
- [ ] แนบสลิป → ฝั่งผู้ขายได้แจ้งเตือน → ยืนยันยอด → กรอกเลขพัสดุ → ลูกค้าได้แจ้งเตือน
- [ ] กดลิงก์ติดตามพัสดุของแต่ละขนส่งที่ใช้จริง ว่าเปิดหน้าถูก
- [ ] แชทไป-กลับ ส่งรูปได้
- [ ] มือถือ: กดกระดิ่ง → **เปิดแจ้งเตือน** (iPhone ต้อง "เพิ่มไปยังหน้าจอโฮม" ก่อน)
- [ ] หลังร้าน → ภาพรวม → **ดาวน์โหลดไฟล์สำรอง** ได้
- [ ] ลบสินค้าทดสอบ / ยกเลิกออเดอร์ทดสอบ

---

## หลังเปิดเว็บแล้ว

**อัปเดตเว็บ:** แก้โค้ดแล้ว `git push` → Railway build และ deploy ให้อัตโนมัติ (เว็บสะดุดไม่กี่วินาทีตอนสลับ)

**สำรองข้อมูล:**
- เซิร์ฟเวอร์สำรองฐานข้อมูลเองทุกวัน เก็บ 7 วันล่าสุดใน `/data/backups`
- **ดาวน์โหลดไฟล์สำรองจากหลังร้านสัปดาห์ละครั้ง** เก็บในเครื่อง/Google Drive — ถ้า volume พังทั้งก้อน นี่คือทางกู้ทางเดียว
- ไฟล์ `.tar.gz` เปิดใน Windows 11 ได้เลย (มี `shop.db`, `uploads/`, `vapid.json`)

**ค่าใช้จ่าย:** Railway Hobby $5/เดือน (รวมเครดิตใช้งาน $5) · โดเมน ~$11/ปี · Cloudflare ฟรี · Clerk ฟรี (ถึง 10,000 ผู้ใช้/เดือน)

---

## แก้ปัญหา

| อาการ | สาเหตุ / วิธีแก้ |
|---|---|
| ล็อกอินแล้วเด้งกลับ / API ตอบ 401 ตลอด | `APP_URL` และ `CLIENT_ORIGIN` ต้องเป็น `https://chanwangkong.com` เป๊ะ (ไม่มี `/` ท้าย) · ถ้าเข้าผ่าน www ต้องตั้ง redirect ไปโดเมนหลักก่อน |
| Clerk verify DNS ไม่ผ่าน | record ของ Clerk ต้องเป็น**เมฆสีเทา** |
| `ERR_TOO_MANY_REDIRECTS` | Cloudflare SSL ตั้งเป็น Flexible → เปลี่ยนเป็น **Full** |
| โดเมนขึ้น 404 ของ Railway | ยังไม่ได้ใส่ **TXT** record หรือ DNS ยังไม่กระจาย (รอได้ถึง 72 ชม.) |
| เว็บขึ้นแต่ API ไม่ทำงาน / หน้า 404 ทุก API | ลืม `RAILPACK_NO_SPA=1` หรือ Start Command ไม่ใช่ `npm start` |
| Deploy fail ที่ healthcheck | ดู Logs — มักเป็นตัวแปร Clerk ผิด หรือยังไม่ได้ผูก volume ที่ `/data` |
| สินค้า/ออเดอร์หายหลัง deploy | volume ไม่ได้ mount ที่ `/data` → ข้อมูลไปอยู่ในเครื่องชั่วคราวของ Railway |
| แชทไม่ realtime | Cloudflare → Network → WebSockets ต้องเปิด |
| แจ้งเตือนบนมือถือไม่มา | ต้องเปิดผ่าน https · iPhone ต้องเพิ่มเว็บไปหน้าจอโฮมก่อน · เช็คว่าไม่ได้บล็อกการแจ้งเตือนในตั้งค่าเบราว์เซอร์ |
| ลูกค้าโดน "ทำรายการบ่อยเกินไป" ทั้งที่ใช้ปกติ | เช็คว่า `BEHIND_CLOUDFLARE=1` (ไม่งั้นทุกคนถูกนับเป็น IP เดียวกัน) |
